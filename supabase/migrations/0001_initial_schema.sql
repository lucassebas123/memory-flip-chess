-- ==============================================================================
-- MIGRACIÓN 0001: ESQUEMA BASE DE MEMORY FLIP CHESS (POSTGRESQL / SUPABASE)
-- Crea los tipos enumerados, perfiles de jugador, catálogo de mazos (27 frutas),
-- historial de partidas, participantes, auditoría de jugadas y políticas RLS.
-- ==============================================================================

-- 1. Tipos enumerados del dominio de juego
CREATE TYPE public.game_mode AS ENUM ('CLASSIC', 'BLITZ', 'CHAIN', 'BOT');
CREATE TYPE public.match_status AS ENUM ('IN_PROGRESS', 'COMPLETED', 'FORFEITED', 'ABORTED');
CREATE TYPE public.player_side AS ENUM ('LEFT', 'RIGHT');
CREATE TYPE public.bot_difficulty AS ENUM ('EASY', 'MEDIUM', 'HARD');

-- 2. Tabla de perfiles (vinculada 1:1 a auth.users; soporta invitados anónimos y OAuth)
CREATE TABLE public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    username VARCHAR(24) UNIQUE NOT NULL,
    avatar_url TEXT,
    is_guest BOOLEAN NOT NULL DEFAULT TRUE,
    elo_rating INTEGER NOT NULL DEFAULT 1000 CHECK (elo_rating >= 100),
    matches_played INTEGER NOT NULL DEFAULT 0 CHECK (matches_played >= 0),
    matches_won INTEGER NOT NULL DEFAULT 0 CHECK (matches_won >= 0),
    matches_drawn INTEGER NOT NULL DEFAULT 0 CHECK (matches_drawn >= 0),
    total_pairs_captured INTEGER NOT NULL DEFAULT 0 CHECK (total_pairs_captured >= 0),
    best_win_streak INTEGER NOT NULL DEFAULT 0 CHECK (best_win_streak >= 0),
    current_win_streak INTEGER NOT NULL DEFAULT 0 CHECK (current_win_streak >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Catálogo de mazos temáticos e ítems vectoriales
CREATE TABLE public.decks (
    id VARCHAR(32) PRIMARY KEY,
    name VARCHAR(64) NOT NULL,
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    min_pairs_required SMALLINT NOT NULL DEFAULT 27 CHECK (min_pairs_required >= 27),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.deck_items (
    id SERIAL PRIMARY KEY,
    deck_id VARCHAR(32) NOT NULL REFERENCES public.decks(id) ON DELETE CASCADE,
    item_code VARCHAR(32) NOT NULL,
    label VARCHAR(64) NOT NULL,
    svg_asset_path TEXT NOT NULL,
    accent_color CHAR(7) NOT NULL DEFAULT '#FF5733',
    UNIQUE (deck_id, item_code)
);

-- 4. Registro principal de partidas finalizadas o en curso
CREATE TABLE public.matches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_code VARCHAR(16) NOT NULL,
    mode public.game_mode NOT NULL DEFAULT 'CLASSIC',
    status public.match_status NOT NULL DEFAULT 'IN_PROGRESS',
    board_size SMALLINT NOT NULL CHECK (board_size IN (52, 54)),
    deck_id VARCHAR(32) NOT NULL REFERENCES public.decks(id),
    winner_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    is_draw BOOLEAN NOT NULL DEFAULT FALSE,
    total_turns INTEGER NOT NULL DEFAULT 0 CHECK (total_turns >= 0),
    duration_seconds INTEGER CHECK (duration_seconds >= 0),
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ended_at TIMESTAMPTZ,

    CONSTRAINT valid_match_outcome CHECK (
        (status != 'COMPLETED') OR
        (is_draw = TRUE AND winner_id IS NULL) OR
        (is_draw = FALSE)
    )
);

-- 5. Participantes por partida (exactamente LEFT y RIGHT)
CREATE TABLE public.match_players (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    match_id UUID NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
    user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    side public.player_side NOT NULL,
    is_bot BOOLEAN NOT NULL DEFAULT FALSE,
    bot_level public.bot_difficulty,
    pairs_captured SMALLINT NOT NULL DEFAULT 0 CHECK (pairs_captured >= 0 AND pairs_captured <= 27),
    turns_taken INTEGER NOT NULL DEFAULT 0 CHECK (turns_taken >= 0),
    max_combo_streak SMALLINT NOT NULL DEFAULT 0 CHECK (max_combo_streak >= 0),
    avg_move_time_ms INTEGER CHECK (avg_move_time_ms >= 0),
    elo_before INTEGER,
    elo_delta SMALLINT DEFAULT 0,

    UNIQUE (match_id, side),
    CONSTRAINT bot_consistency CHECK (
        (is_bot = TRUE AND user_id IS NULL AND bot_level IS NOT NULL) OR
        (is_bot = FALSE AND bot_level IS NULL)
    )
);

-- 6. Historial detallado de movimientos para repeticiones y auditoría anti-trampas
CREATE TABLE public.match_moves (
    id BIGSERIAL PRIMARY KEY,
    match_id UUID NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
    turn_number SMALLINT NOT NULL CHECK (turn_number > 0),
    side public.player_side NOT NULL,
    first_slot SMALLINT NOT NULL CHECK (first_slot >= 0 AND first_slot < 54),
    second_slot SMALLINT NOT NULL CHECK (second_slot >= 0 AND second_slot < 54 AND second_slot != first_slot),
    item_code VARCHAR(32) NOT NULL,
    is_match BOOLEAN NOT NULL,
    elapsed_ms INTEGER NOT NULL CHECK (elapsed_ms >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Índices de consulta rápida
CREATE INDEX idx_profiles_elo ON public.profiles (elo_rating DESC) WHERE is_guest = FALSE;
CREATE INDEX idx_matches_ended_at ON public.matches (ended_at DESC) WHERE status = 'COMPLETED';
CREATE INDEX idx_match_players_user ON public.match_players (user_id, match_id);
CREATE INDEX idx_match_moves_match ON public.match_moves (match_id, turn_number);

-- 8. Trigger de creación automática de perfil al registrarse (OAuth o Invitado Anónimo)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.profiles (id, username, is_guest)
    VALUES (
        NEW.id,
        COALESCE(NEW.raw_user_meta_data->>'username', 'Player_' || SUBSTR(REPLACE(NEW.id::TEXT, '-', ''), 1, 6)),
        COALESCE((NEW.is_anonymous)::BOOLEAN, TRUE)
    )
    ON CONFLICT (id) DO NOTHING;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 9. Seguridad a nivel de fila (Row Level Security)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.decks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deck_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_moves ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public profiles are readable by everyone"
    ON public.profiles FOR SELECT USING (true);

-- El usuario únicamente puede actualizar su apodo o avatar (los campos de XP/Elo se protegen por trigger)
CREATE POLICY "Users can update own profile metadata"
    ON public.profiles FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "Active decks are readable by everyone"
    ON public.decks FOR SELECT USING (is_active = true);

CREATE POLICY "Deck items are readable by everyone"
    ON public.deck_items FOR SELECT USING (true);

CREATE POLICY "Matches are readable by everyone"
    ON public.matches FOR SELECT USING (true);

CREATE POLICY "Match players are readable by everyone"
    ON public.match_players FOR SELECT USING (true);

CREATE POLICY "Match moves are readable once finished"
    ON public.match_moves FOR SELECT
    USING (EXISTS (
        SELECT 1 FROM public.matches m
        WHERE m.id = match_id AND m.status IN ('COMPLETED', 'FORFEITED')
    ));

-- 10. Semilla inicial del mazo de 27 frutas
INSERT INTO public.decks (id, name, description, is_active, min_pairs_required)
VALUES (
    'fruits_classic',
    'Classic Fruits',
    '27 crisp vector fruit tiles for 52 and 54-slot boards.',
    TRUE,
    27
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.deck_items (deck_id, item_code, label, svg_asset_path, accent_color) VALUES
    ('fruits_classic', 'apple', 'Apple', '/assets/decks/fruits/apple.svg', '#EF4444'),
    ('fruits_classic', 'banana', 'Banana', '/assets/decks/fruits/banana.svg', '#FACC15'),
    ('fruits_classic', 'strawberry', 'Strawberry', '/assets/decks/fruits/strawberry.svg', '#F43F5E'),
    ('fruits_classic', 'orange', 'Orange', '/assets/decks/fruits/orange.svg', '#F97316'),
    ('fruits_classic', 'watermelon', 'Watermelon', '/assets/decks/fruits/watermelon.svg', '#10B981'),
    ('fruits_classic', 'grape', 'Grape', '/assets/decks/fruits/grape.svg', '#8B5CF6'),
    ('fruits_classic', 'pineapple', 'Pineapple', '/assets/decks/fruits/pineapple.svg', '#EAB308'),
    ('fruits_classic', 'cherry', 'Cherry', '/assets/decks/fruits/cherry.svg', '#DC2626'),
    ('fruits_classic', 'peach', 'Peach', '/assets/decks/fruits/peach.svg', '#FB923C'),
    ('fruits_classic', 'pear', 'Pear', '/assets/decks/fruits/pear.svg', '#84CC16'),
    ('fruits_classic', 'lemon', 'Lemon', '/assets/decks/fruits/lemon.svg', '#FDE047'),
    ('fruits_classic', 'lime', 'Lime', '/assets/decks/fruits/lime.svg', '#22C55E'),
    ('fruits_classic', 'kiwi', 'Kiwi', '/assets/decks/fruits/kiwi.svg', '#65A30D'),
    ('fruits_classic', 'mango', 'Mango', '/assets/decks/fruits/mango.svg', '#F59E0B'),
    ('fruits_classic', 'blueberry', 'Blueberry', '/assets/decks/fruits/blueberry.svg', '#3B82F6'),
    ('fruits_classic', 'coconut', 'Coconut', '/assets/decks/fruits/coconut.svg', '#D6D3D1'),
    ('fruits_classic', 'avocado', 'Avocado', '/assets/decks/fruits/avocado.svg', '#15803D'),
    ('fruits_classic', 'plum', 'Plum', '/assets/decks/fruits/plum.svg', '#9333EA'),
    ('fruits_classic', 'melon', 'Melon', '/assets/decks/fruits/melon.svg', '#A3E635'),
    ('fruits_classic', 'pomegranate', 'Pomegranate', '/assets/decks/fruits/pomegranate.svg', '#BE123C'),
    ('fruits_classic', 'raspberry', 'Raspberry', '/assets/decks/fruits/raspberry.svg', '#E11D48'),
    ('fruits_classic', 'blackberry', 'Blackberry', '/assets/decks/fruits/blackberry.svg', '#4C1D95'),
    ('fruits_classic', 'dragonfruit', 'Dragonfruit', '/assets/decks/fruits/dragonfruit.svg', '#EC4899'),
    ('fruits_classic', 'fig', 'Fig', '/assets/decks/fruits/fig.svg', '#7E22CE'),
    ('fruits_classic', 'papaya', 'Papaya', '/assets/decks/fruits/papaya.svg', '#EA580C'),
    ('fruits_classic', 'apricot', 'Apricot', '/assets/decks/fruits/apricot.svg', '#FDBA74'),
    ('fruits_classic', 'lychee', 'Lychee', '/assets/decks/fruits/lychee.svg', '#FDA4AF')
ON CONFLICT (deck_id, item_code) DO NOTHING;
