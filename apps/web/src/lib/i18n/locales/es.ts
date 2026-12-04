// ==============================================================================
// DICCIONARIO EN ESPAÑOL (IDIOMA PRINCIPAL POR DEFECTO)
// Contiene todos los textos visibles de la interfaz, modos, rangos y frutas.
// ==============================================================================

export const esLocale: Record<string, string> = {
  'app.name': 'Memory Flip Chess',
  'app.tagline': 'Tablero octogonal táctico en tiempo real',

  // Navegación
  'nav.play': 'Jugar',
  'nav.ranks': 'Rangos y Resets',
  'nav.leaderboard': 'Rankings',
  'nav.profile': 'Perfil',

  // Banner de cuenta no invasiva
  'auth.guestBanner': 'Progreso guardado localmente como invitado.',
  'auth.protectCta': 'Proteger cuenta',
  'auth.protected': 'Cuenta vinculada',
  'auth.nicknameLabel': 'Tu apodo en mesa',
  'auth.nicknamePlaceholder': 'Ej. Kael_97',
  'auth.saveNickname': 'Guardar',

  // Inicio y creación de partidas
  'home.heroTitle': 'Levanta, memoriza y domina el tablero.',
  'home.heroSubtitle': 'Juega contra la IA con memoria humana, en local 1v1 o crea una sala privada online.',
  'home.quickSetup': 'Configuración de Partida',
  'home.modeLabel': 'Modo de Juego',
  'home.boardSizeLabel': 'Tamaño del Tablero',
  'home.board52': '52 casillas (26 pares · Octogonal)',
  'home.board54': '54 casillas (27 pares · Hexagonal)',
  'home.botDifficultyLabel': 'Memoria del Bot',
  'home.playVsBot': 'Jugar contra Bot',
  'home.playLocalPvp': 'Local 1v1 (Mismo dispositivo)',
  'home.playOnlineSoon': 'Crear Sala Online (Etapa 3)',
  'home.exploreRanks': 'Ver Códigos de Rangos y Resets',

  // Modos y dificultades
  'mode.CLASSIC': 'Clásico',
  'mode.CLASSIC.desc': 'Turnos sin reloj. Si aciertas, conservas el turno.',
  'mode.BLITZ': 'Contrarreloj (Blitz)',
  'mode.BLITZ.desc': '5 segundos por jugada. Velocidad pura.',
  'mode.CHAIN': 'Cadena (Hardcore)',
  'mode.CHAIN.desc': 'Reloj decreciente (4s→3s→2s). Cada 3 aciertos robas 1 par.',
  'mode.BOT': 'Entrenamiento Bot',
  'mode.BOT.desc': 'Práctica contra IA con memoria limitada.',

  'bot.EASY': 'Fácil (4 fichas)',
  'bot.MEDIUM': 'Medio (10 fichas)',
  'bot.HARD': 'Difícil (22 fichas)',

  // Sala de juego y tablero
  'game.yourTurn': 'Tu turno',
  'game.opponentTurn': 'Turno de {name}',
  'game.memorize': 'Memorizando fichas...',
  'game.paused': 'Partida pausada por desconexión',
  'game.pairsLeft': 'Pares restantes: {count}',
  'game.comboBadge': '¡Racha x{count}!',
  'game.stolenAlert': '¡Robo de Cadena! +1 par del oponente',
  'game.timeoutAlert': '¡Tiempo agotado! Cambio de turno',
  'game.leftTray': 'Ranura Izquierda',
  'game.rightTray': 'Ranura Derecha',
  'game.pairsUnit': 'pares',
  'game.backHome': 'Salir al menú',
  'game.rematch': 'Revancha instantánea',
  'game.victoryTitle': '¡Victoria para {name}!',
  'game.drawTitle': '¡Empate exacto!',
  'game.finishPairs': 'Todos los pares del tablero han sido capturados.',
  'game.finishForfeit': 'Victoria técnica por abandono del rival.',
  'game.rewardsTitle': 'Recompensas obtenidas',
  'game.xpBase': 'XP Base',
  'game.xpBoost': 'Bono Multiplicador',
  'game.xpTotal': 'XP Total ganada',
  'game.rpTotal': 'Puntos de Ranking (RP)',
  'game.botNoRpHint': 'Las partidas contra Bot otorgan 50% XP y no suman RP.',

  // Progresión, niveles y resets
  'progression.levelShort': 'Nv.',
  'progression.resetLabel': 'Reset',
  'progression.readyToReset': '¡NIVEL 100 ALCANZADO!',
  'progression.triggerResetBtn': 'ASCENDER (RESET)',
  'progression.resetModalTitle': 'Ceremonia de Ascenso',
  'progression.resetModalDesc': 'Volverás al Nivel 1 con 0 XP, obtendrás el emblema [ {nextReset} ] ({tierName}) y desbloquearás permanentemente su estética y efecto de ventosa.',
  'progression.confirmReset': 'Confirmar Ascenso',
  'progression.cancel': 'Cancelar',
  'progression.xpRemaining': '{current} / {required} XP',
  'progression.boostActive': 'Bono x{mult} XP activo',

  // Títulos de nivel (1..100)
  'ranks.level.beginner.title': 'Principiante',
  'ranks.level.beginner.perk': 'Placa limpia y barra de progreso base.',
  'ranks.level.advanced.title': 'Avanzado',
  'ranks.level.advanced.perk': 'Añade muescas laterales en la barra de experiencia.',
  'ranks.level.tactician.title': 'Táctico',
  'ranks.level.tactician.perk': 'Emblema geométrico detrás del indicador de nivel.',
  'ranks.level.master.title': 'Maestro',
  'ranks.level.master.perk': 'Borde doble metálico en el avatar y brillo sutil de turno.',
  'ranks.level.grandmaster.title': 'Gran Maestro',
  'ranks.level.grandmaster.perk': 'Corona superior en la placa; pulsa en dorado al llegar a Nivel 100.',

  // Nombres y efectos de los 11 tiers de Reset
  'ranks.reset.aspirant.name': 'Aspirante',
  'ranks.reset.aspirant.effect': 'Estética base limpia y sombra estándar al levantar fichas.',
  'ranks.reset.elite_1.name': 'Élite I',
  'ranks.reset.elite_1.effect': 'Destello cobrizo en el borde de la ficha al pasar la ventosa.',
  'ranks.reset.elite_2.name': 'Élite II',
  'ranks.reset.elite_2.effect': 'Estela plateada breve cuando la ficha gira en el aire.',
  'ranks.reset.elite_3.name': 'Élite III',
  'ranks.reset.elite_3.effect': 'Marco dorado sólido y chispas doradas al acertar un par.',
  'ranks.reset.platinum.name': 'Platino',
  'ranks.reset.platinum.effect': 'Halo luminoso turquesa alrededor de la ventosa al succionar.',
  'ranks.reset.emerald.name': 'Esmeralda',
  'ranks.reset.emerald.effect': 'Onda expansiva verde en el tablero al lograr combo de 2+ pares.',
  'ranks.reset.sapphire.name': 'Zafiro',
  'ranks.reset.sapphire.effect': 'Destellos eléctricos azules en la ranura lateral al apilar puntos.',
  'ranks.reset.ruby.name': 'Rubí',
  'ranks.reset.ruby.effect': 'Pulso carmesí incandescente en su mitad del tablero durante su turno.',
  'ranks.reset.amethyst.name': 'Amatista',
  'ranks.reset.amethyst.effect': 'Aura violeta en las fichas reveladas y partículas místicas.',
  'ranks.reset.obsidian.name': 'Obsidiana',
  'ranks.reset.obsidian.effect': 'Placa volcánica oscura con grietas de magma y chispas ígneas.',
  'ranks.reset.mythic.name': 'Mítico',
  'ranks.reset.mythic.effect': 'Marco holográfico tornasol animado, estela prismática y sonido exclusivo.',

  // Vista /ranks (Códice de Progresión)
  'ranks.pageTitle': 'Códice de Rangos, Niveles y Resets',
  'ranks.pageSubtitle': 'Previsualiza cómo lucirá tu nombre al escalar niveles, ascender de Reset y conquistar los rankings.',
  'ranks.previewTitle': 'Tu Placa del Futuro (Previsualizador en Vivo)',
  'ranks.selectReset': 'Simular Reset (0 a 10+)',
  'ranks.selectLevel': 'Simular Nivel (1 a 100)',
  'ranks.testSuctionBtn': 'Probar Ventosa',
  'ranks.testSuctionHint': 'Haz clic en la ficha para ver el brillo y giro de este Reset.',
  'ranks.distanceSame': '¡Este es tu rango y nivel actual!',
  'ranks.distanceAhead': 'Tu estado actual: Reset {curReset} · Nv. {curLevel} — Estás a {diff} niveles de esta vista.',
  'ranks.distanceBehind': 'Ya superaste este rango (actual: Reset {curReset} · Nv. {curLevel}).',
  'ranks.galleryResetsTitle': 'Galería Oficial de Resets (Prestigio)',
  'ranks.galleryLevelsTitle': 'Escalera de Niveles por Ciclo (1 al 100 · 82.665 XP)',
  'ranks.galleryRewardsTitle': 'Premios de Ranking Diario y Semanal',
  'ranks.dailyRewardsTitle': 'Cierre Diario (00:00 UTC-3)',
  'ranks.weeklyRewardsTitle': 'Cierre Semanal (Lunes 00:00 UTC-3)',
  'ranks.minMatchesNote': 'Requisito mínimo: 3 partidas online en el período. El bono x2 multiplica solo XP, nunca RP.',
  'ranks.badge.DAILY_CHAMP': 'Campeón del Día',
  'ranks.badge.WEEKLY_KING': 'Rey de la Semana',
  'ranks.badge.WEEKLY_RUNNER_UP': 'Subcampeón Semanal',

  // Rankings
  'leaderboard.title': 'Rankings Competitivos',
  'leaderboard.subtitle': 'Sprints cortos sin tabla anual: cada día y cada lunes todos arrancan desde 0 RP.',
  'leaderboard.dailyTab': 'Ranking Diario',
  'leaderboard.weeklyTab': 'Ranking Semanal',
  'leaderboard.resetsIn': 'Reinicia en {time}',
  'leaderboard.pendingStage5': 'La tabla en vivo se conectará a Supabase en la Etapa 5. Aquí puedes ver la estructura de premios y posiciones.',
  'leaderboard.colRank': '#',
  'leaderboard.colPlayer': 'Jugador',
  'leaderboard.colWins': 'Victorias',
  'leaderboard.colRp': 'Puntos (RP)',

  // Perfil
  'profile.title': 'Mi Perfil de Jugador',
  'profile.statsPlayed': 'Partidas',
  'profile.statsWins': 'Victorias',
  'profile.statsPairs': 'Pares Capturados',
  'profile.statsStreak': 'Mejor Racha',

  // Mazos y 27 frutas
  'decks.fruits_classic.name': 'Frutas Clásicas',
  'decks.fruits_classic.description': '27 ilustraciones vectoriales nítidas inspiradas en el tablero físico original.',
  'decks.fruits.apple': 'Manzana',
  'decks.fruits.banana': 'Banana',
  'decks.fruits.strawberry': 'Frutilla',
  'decks.fruits.orange': 'Naranja',
  'decks.fruits.watermelon': 'Sandía',
  'decks.fruits.grape': 'Uva',
  'decks.fruits.pineapple': 'Ananá',
  'decks.fruits.cherry': 'Cereza',
  'decks.fruits.peach': 'Durazno',
  'decks.fruits.pear': 'Pera',
  'decks.fruits.lemon': 'Limón',
  'decks.fruits.lime': 'Lima',
  'decks.fruits.kiwi': 'Kiwi',
  'decks.fruits.mango': 'Mango',
  'decks.fruits.blueberry': 'Arándano',
  'decks.fruits.coconut': 'Coco',
  'decks.fruits.avocado': 'Palta',
  'decks.fruits.plum': 'Ciruela',
  'decks.fruits.melon': 'Melón',
  'decks.fruits.pomegranate': 'Granada',
  'decks.fruits.raspberry': 'Frambuesa',
  'decks.fruits.blackberry': 'Mora',
  'decks.fruits.dragonfruit': 'Pitaya',
  'decks.fruits.fig': 'Higo',
  'decks.fruits.papaya': 'Papaya',
  'decks.fruits.apricot': 'Damasco',
  'decks.fruits.lychee': 'Lichi'
};

// Extensiones Etapa 3: Multijugador online, lobby, invitación y reconexión
Object.assign(esLocale, {
  'home.createOnlineRoom': 'Crear Sala Privada Online',
  'home.joinByCodeLabel': '¿Tienes un código de sala?',
  'home.joinByCodePlaceholder': 'Ej. K7M9PQ',
  'home.joinByCodeBtn': 'Unirse',

  'online.lobbyTitle': 'Sala Privada Online',
  'online.roomCode': 'Código de sala',
  'online.copyInvite': 'Copiar enlace de invitación',
  'online.inviteCopied': '¡Enlace copiado!',
  'online.waitingOpponent': 'Esperando a que se una un oponente...',
  'online.readyBtn': 'Estoy Listo',
  'online.cancelReadyBtn': 'Cancelar Listo',
  'online.statusReady': 'Listo',
  'online.statusWaiting': 'Preparándose',
  'online.spectatorBanner': 'Sala llena: estás viendo la partida como espectador.',
  'online.connecting': 'Conectando al servidor...',
  'online.reconnecting': 'Reconectando...',
  'online.connected': 'En línea',
  'online.disconnected': 'Desconectado',
  'online.disconnectPause': 'Rival desconectado · Esperando reconexión ({seconds}s)...',
  'online.waitingRematch': 'Esperando confirmación de revancha del rival...',
  'online.startHint': 'La partida comienza automáticamente cuando ambos pulsen "Estoy Listo".'
});

// Extensiones Etapa 4: Controles de audio y prueba sonora en Códice
Object.assign(esLocale, {
  'audio.mute': 'Silenciar sonido',
  'audio.unmute': 'Activar sonido',
  'ranks.testMatchSound': 'Probar Sonido de Acierto'
});

// Extensiones Etapa 5: Supabase, vinculación de cuenta, historial y rankings en vivo
Object.assign(esLocale, {
  'profile.protectTitle': 'Proteger progreso en la nube',
  'profile.protectDesc': 'Vincula tu cuenta en 1 clic sin perder tu nivel, tus Resets ni tu historial.',
  'profile.linkGoogle': 'Vincular con Google',
  'profile.emailPlaceholder': 'tu@correo.com',
  'profile.linkEmailBtn': 'Enviar enlace mágico',
  'profile.emailSent': 'Revisa tu correo para confirmar la vinculación de tu cuenta.',
  'profile.localOnlyNotice': 'Modo local activo: configura PUBLIC_SUPABASE_URL y PUBLIC_SUPABASE_ANON_KEY en apps/web/.env para activar guardado en la nube.',
  'profile.boostBanner': '¡Bono activo ⚡ x{mult} XP · Quedan {time}!',
  'profile.eloLabel': 'Elo Competitivo',
  'profile.recentMatches': 'Últimas Partidas Online',
  'profile.noMatchesYet': 'Todavía no tienes partidas online registradas.',
  'profile.outcomeWin': 'Victoria',
  'profile.outcomeDraw': 'Empate',
  'profile.outcomeLoss': 'Derrota',

  'leaderboard.liveBadge': 'En vivo · Supabase',
  'leaderboard.demoNotice': 'Mostrando datos de ejemplo. Configura Supabase en apps/web/.env para consultar la tabla real.',
  'leaderboard.emptyPeriod': 'Aún no hay partidas puntuadas en este período. ¡Juega una partida online y toma el #1!',
  'leaderboard.refreshBtn': 'Actualizar'
});
