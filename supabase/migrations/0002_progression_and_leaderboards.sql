-- ==============================================================================
-- MIGRACIÓN 0002 (IDEMPOTENTE Y CORREGIDA): PROGRESIÓN, RESETS Y RANKINGS
-- ==============================================================================

ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS current_xp INTEGER NOT NULL DEFAULT 0 CHECK (current_xp >= 0),
    ADD COLUMN IF NOT EXISTS level SMALLINT NOT NULL DEFAULT 1 CHECK (level >= 1 AND level <= 100),
    ADD COLUMN IF NOT EXISTS reset_count SMALLINT NOT NULL DEFAULT 0 CHECK (reset_count >= 0),
    ADD COLUMN IF NOT EXISTS xp_boost_multiplier NUMERIC(3,2) NOT NULL DEFAULT 1.00 CHECK (xp_boost_multiplier >= 1.00),
    ADD COLUMN IF NOT EXISTS xp_boost_expires_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS active_badge VARCHAR(32),
    ADD COLUMN IF NOT EXISTS badge_expires_at TIMESTAMPTZ;

CREATE OR REPLACE FUNCTION public.guard_profile_server_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
    IF current_user IN ('authenticated', 'anon') THEN
        NEW.current_xp := OLD.current_xp;
        NEW.level := OLD.level;
        NEW.reset_count := OLD.reset_count;
        NEW.elo_rating := OLD.elo_rating;
        NEW.matches_played := OLD.matches_played;
        NEW.matches_won := OLD.matches_won;
        NEW.matches_drawn := OLD.matches_drawn;
        NEW.total_pairs_captured := OLD.total_pairs_captured;
        NEW.best_win_streak := OLD.best_win_streak;
        NEW.current_win_streak := OLD.current_win_streak;
        NEW.xp_boost_multiplier := OLD.xp_boost_multiplier;
        NEW.xp_boost_expires_at := OLD.xp_boost_expires_at;
        NEW.active_badge := OLD.active_badge;
        NEW.badge_expires_at := OLD.badge_expires_at;
    END IF;
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_profile_server_fields ON public.profiles;
CREATE TRIGGER trg_guard_profile_server_fields
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.guard_profile_server_fields();

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_type t
        JOIN pg_namespace n ON n.oid = t.typnamespace
        WHERE t.typname = 'leaderboard_period' AND n.nspname = 'public'
    ) THEN
        CREATE TYPE public.leaderboard_period AS ENUM ('DAILY', 'WEEKLY');
    END IF;
END
$$;

CREATE TABLE IF NOT EXISTS public.leaderboard_entries (
    period_type public.leaderboard_period NOT NULL,
    period_key VARCHAR(10) NOT NULL,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    ranking_points INTEGER NOT NULL DEFAULT 0 CHECK (ranking_points >= 0),
    matches_won INTEGER NOT NULL DEFAULT 0 CHECK (matches_won >= 0),
    matches_played INTEGER NOT NULL DEFAULT 0 CHECK (matches_played >= 0),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    PRIMARY KEY (period_type, period_key, user_id)
);

CREATE INDEX IF NOT EXISTS idx_leaderboard_top
    ON public.leaderboard_entries (period_type, period_key, ranking_points DESC, matches_won DESC, updated_at ASC);

ALTER TABLE public.leaderboard_entries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Leaderboards are readable by everyone" ON public.leaderboard_entries;
CREATE POLICY "Leaderboards are readable by everyone"
    ON public.leaderboard_entries FOR SELECT USING (true);

CREATE TABLE IF NOT EXISTS public.period_rewards_log (
    period_type public.leaderboard_period NOT NULL,
    period_key VARCHAR(10) NOT NULL,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    rank_position SMALLINT NOT NULL CHECK (rank_position >= 1 AND rank_position <= 10),
    xp_awarded INTEGER NOT NULL DEFAULT 0,
    boost_multiplier NUMERIC(3,2) NOT NULL DEFAULT 1.00,
    boost_hours SMALLINT NOT NULL DEFAULT 0,
    claimed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    PRIMARY KEY (period_type, period_key, user_id)
);

ALTER TABLE public.period_rewards_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Period rewards log is readable by everyone" ON public.period_rewards_log;
CREATE POLICY "Period rewards log is readable by everyone"
    ON public.period_rewards_log FOR SELECT USING (true);

CREATE OR REPLACE FUNCTION public.apply_match_rewards(
    p_user_id UUID,
    p_xp_base INTEGER,
    p_rp_gained INTEGER,
    p_won BOOLEAN,
    p_ignore_boost BOOLEAN DEFAULT FALSE
)
RETURNS TABLE (
    new_level SMALLINT,
    new_xp INTEGER,
    final_xp_gained INTEGER,
    applied_multiplier NUMERIC(3,2),
    can_reset BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_level SMALLINT;
    v_xp INTEGER;
    v_xp_needed INTEGER;
    v_mult NUMERIC(3,2) := 1.00;
    v_expires TIMESTAMPTZ;
    v_final_xp INTEGER;
    v_daily_key VARCHAR(10);
    v_weekly_key VARCHAR(10);
BEGIN
    v_daily_key := TO_CHAR(NOW() AT TIME ZONE 'America/Argentina/Buenos_Aires', 'YYYY-MM-DD');
    v_weekly_key := TO_CHAR(NOW() AT TIME ZONE 'America/Argentina/Buenos_Aires', 'IYYY-"W"IW');

    SELECT level, current_xp, xp_boost_multiplier, xp_boost_expires_at
    INTO v_level, v_xp, v_mult, v_expires
    FROM public.profiles WHERE id = p_user_id FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Profile not found for user %', p_user_id;
    END IF;

    IF p_ignore_boost OR v_expires IS NULL OR v_expires <= NOW() THEN
        v_mult := 1.00;
    END IF;

    v_final_xp := ROUND(p_xp_base * v_mult);
    v_xp := v_xp + v_final_xp;

    WHILE v_level < 100 LOOP
        v_xp_needed := 100 + (v_level - 1) * 15;
        EXIT WHEN v_xp < v_xp_needed;
        v_xp := v_xp - v_xp_needed;
        v_level := v_level + 1;
    END LOOP;

    IF v_level = 100 THEN
        v_xp := LEAST(v_xp, 100 + 99 * 15);
    END IF;

    UPDATE public.profiles
    SET level = v_level,
        current_xp = v_xp,
        xp_boost_multiplier = CASE WHEN xp_boost_expires_at <= NOW() THEN 1.00 ELSE xp_boost_multiplier END,
        xp_boost_expires_at = CASE WHEN xp_boost_expires_at <= NOW() THEN NULL ELSE xp_boost_expires_at END,
        active_badge = CASE WHEN badge_expires_at <= NOW() THEN NULL ELSE active_badge END,
        badge_expires_at = CASE WHEN badge_expires_at <= NOW() THEN NULL ELSE badge_expires_at END,
        updated_at = NOW()
    WHERE id = p_user_id;

    IF p_rp_gained > 0 THEN
        INSERT INTO public.leaderboard_entries (period_type, period_key, user_id, ranking_points, matches_won, matches_played)
        VALUES
            ('DAILY', v_daily_key, p_user_id, p_rp_gained, CASE WHEN p_won THEN 1 ELSE 0 END, 1),
            ('WEEKLY', v_weekly_key, p_user_id, p_rp_gained, CASE WHEN p_won THEN 1 ELSE 0 END, 1)
        ON CONFLICT (period_type, period_key, user_id) DO UPDATE SET
            ranking_points = leaderboard_entries.ranking_points + EXCLUDED.ranking_points,
            matches_won = leaderboard_entries.matches_won + EXCLUDED.matches_won,
            matches_played = leaderboard_entries.matches_played + 1,
            updated_at = NOW();
    END IF;

    RETURN QUERY SELECT v_level, v_xp, v_final_xp, v_mult, (v_level = 100);
END;
$$;

REVOKE ALL ON FUNCTION public.apply_match_rewards(UUID, INTEGER, INTEGER, BOOLEAN, BOOLEAN) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_match_rewards(UUID, INTEGER, INTEGER, BOOLEAN, BOOLEAN) TO service_role;

CREATE OR REPLACE FUNCTION public.trigger_player_reset()
RETURNS TABLE (new_reset_count SMALLINT, new_level SMALLINT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_reset SMALLINT;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    UPDATE public.profiles
    SET level = 1,
        current_xp = 0,
        reset_count = reset_count + 1,
        updated_at = NOW()
    WHERE id = v_uid AND level = 100
    RETURNING reset_count INTO v_reset;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Player must reach level 100 before triggering a reset';
    END IF;

    RETURN QUERY SELECT v_reset, 1::SMALLINT;
END;
$$;

REVOKE ALL ON FUNCTION public.trigger_player_reset() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.trigger_player_reset() TO authenticated;

CREATE OR REPLACE FUNCTION public.settle_leaderboard_period(
    p_period_type public.leaderboard_period,
    p_period_key VARCHAR(10)
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    rec RECORD;
    v_xp_bonus INTEGER;
    v_boost NUMERIC(3,2);
    v_boost_hours SMALLINT;
    v_badge VARCHAR(32);
    v_badge_hours SMALLINT;
    v_processed INTEGER := 0;
BEGIN
    FOR rec IN
        SELECT user_id,
               ROW_NUMBER() OVER (ORDER BY ranking_points DESC, matches_won DESC, updated_at ASC) AS pos
        FROM public.leaderboard_entries
        WHERE period_type = p_period_type
          AND period_key = p_period_key
          AND matches_played >= 3
        LIMIT 10
    LOOP
        v_xp_bonus := 0;
        v_boost := 1.00;
        v_boost_hours := 0;
        v_badge := NULL;
        v_badge_hours := 0;

        IF p_period_type = 'DAILY' THEN
            v_xp_bonus := CASE rec.pos
                WHEN 1 THEN 500
                WHEN 2 THEN 300
                WHEN 3 THEN 200
                ELSE 100
            END;
            IF rec.pos = 1 THEN
                v_badge := 'DAILY_CHAMP';
                v_badge_hours := 24;
            END IF;

        ELSIF p_period_type = 'WEEKLY' THEN
            EXIT WHEN rec.pos > 3;
            IF rec.pos = 1 THEN
                v_xp_bonus := 1000;
                v_boost := 2.00;
                v_boost_hours := 48;
                v_badge := 'WEEKLY_KING';
                v_badge_hours := 168;
            ELSIF rec.pos = 2 THEN
                v_xp_bonus := 600;
                v_boost := 1.50;
                v_boost_hours := 24;
                v_badge := 'WEEKLY_RUNNER_UP';
                v_badge_hours := 168;
            ELSIF rec.pos = 3 THEN
                v_xp_bonus := 500;
            END IF;
        END IF;

        INSERT INTO public.period_rewards_log (
            period_type, period_key, user_id, rank_position, xp_awarded, boost_multiplier, boost_hours
        )
        VALUES (
            p_period_type, p_period_key, rec.user_id, rec.pos, v_xp_bonus, v_boost, v_boost_hours
        )
        ON CONFLICT (period_type, period_key, user_id) DO NOTHING;

        IF FOUND THEN
            PERFORM public.apply_match_rewards(rec.user_id, v_xp_bonus, 0, FALSE, TRUE);

            IF v_boost > 1.00 THEN
                UPDATE public.profiles
                SET xp_boost_multiplier = v_boost,
                    xp_boost_expires_at = NOW() + (v_boost_hours || ' hours')::INTERVAL,
                    updated_at = NOW()
                WHERE id = rec.user_id;
            END IF;

            IF v_badge IS NOT NULL THEN
                UPDATE public.profiles
                SET active_badge = v_badge,
                    badge_expires_at = NOW() + (v_badge_hours || ' hours')::INTERVAL,
                    updated_at = NOW()
                WHERE id = rec.user_id;
            END IF;

            v_processed := v_processed + 1;
        END IF;
    END LOOP;

    RETURN v_processed;
END;
$$;

REVOKE ALL ON FUNCTION public.settle_leaderboard_period(public.leaderboard_period, VARCHAR) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.settle_leaderboard_period(public.leaderboard_period, VARCHAR) TO service_role;

CREATE OR REPLACE FUNCTION public.settle_previous_periods()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_yesterday_key VARCHAR(10);
    v_last_week_key VARCHAR(10);
    v_daily_count INTEGER;
    v_weekly_count INTEGER;
BEGIN
    v_yesterday_key := TO_CHAR((NOW() AT TIME ZONE 'America/Argentina/Buenos_Aires') - INTERVAL '1 day', 'YYYY-MM-DD');
    v_last_week_key := TO_CHAR((NOW() AT TIME ZONE 'America/Argentina/Buenos_Aires') - INTERVAL '7 days', 'IYYY-"W"IW');

    v_daily_count := public.settle_leaderboard_period('DAILY', v_yesterday_key);
    v_weekly_count := public.settle_leaderboard_period('WEEKLY', v_last_week_key);

    RETURN jsonb_build_object(
        'dailyKey', v_yesterday_key,
        'dailyProcessed', v_daily_count,
        'weeklyKey', v_last_week_key,
        'weeklyProcessed', v_weekly_count
    );
END;
$$;

REVOKE ALL ON FUNCTION public.settle_previous_periods() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.settle_previous_periods() TO service_role, authenticated;
