// ==============================================================================
// DICCIONARIO EN INGLÉS (IDIOMA SECUNDARIO UNIVERSAL SELECCIONABLE)
// Mantiene exactamente las mismas claves que es.ts para cambio instantáneo.
// ==============================================================================

export const enLocale: Record<string, string> = {
  'app.name': 'Memory Flip Chess',
  'app.tagline': 'Real-time tactical octagonal board',

  // Navegación
  'nav.play': 'Play',
  'nav.ranks': 'Ranks & Resets',
  'nav.leaderboard': 'Leaderboards',
  'nav.profile': 'Profile',

  // Banner de cuenta no invasiva
  'auth.guestBanner': 'Progress saved locally as guest.',
  'auth.protectCta': 'Protect account',
  'auth.protected': 'Account linked',
  'auth.nicknameLabel': 'Your table nickname',
  'auth.nicknamePlaceholder': 'e.g. Kael_97',
  'auth.saveNickname': 'Save',

  // Inicio y creación de partidas
  'home.heroTitle': 'Flip, memorize, and rule the board.',
  'home.heroSubtitle': 'Play against human-like memory AI, local 1v1, or host a private online room.',
  'home.quickSetup': 'Match Setup',
  'home.modeLabel': 'Game Mode',
  'home.boardSizeLabel': 'Board Size',
  'home.board52': '52 tiles (26 pairs · Octagonal)',
  'home.board54': '54 tiles (27 pairs · Hexagonal)',
  'home.botDifficultyLabel': 'Bot Memory',
  'home.playVsBot': 'Play vs Bot',
  'home.playLocalPvp': 'Local 1v1 (Same Device)',
  'home.playOnlineSoon': 'Create Online Room (Stage 3)',
  'home.exploreRanks': 'Explore Ranks & Resets Codex',

  // Modos y dificultades
  'mode.CLASSIC': 'Classic',
  'mode.CLASSIC.desc': 'Untimed turns. Match a pair to keep your turn.',
  'mode.BLITZ': 'Blitz (Timed)',
  'mode.BLITZ.desc': '5 seconds per move. Pure speed.',
  'mode.CHAIN': 'Chain (Hardcore)',
  'mode.CHAIN.desc': 'Shrinking timer (4s→3s→2s). Every 3 matches steals 1 pair.',
  'mode.BOT': 'Bot Practice',
  'mode.BOT.desc': 'Train against an AI with realistic limited memory.',

  'bot.EASY': 'Easy (4 tiles)',
  'bot.MEDIUM': 'Medium (10 tiles)',
  'bot.HARD': 'Hard (22 tiles)',

  // Sala de juego y tablero
  'game.yourTurn': 'Your turn',
  'game.opponentTurn': "{name}'s turn",
  'game.memorize': 'Memorizing tiles...',
  'game.paused': 'Match paused due to disconnection',
  'game.pairsLeft': 'Pairs left: {count}',
  'game.comboBadge': 'Streak x{count}!',
  'game.stolenAlert': 'Chain Steal! +1 pair from opponent',
  'game.timeoutAlert': 'Time up! Switching turn',
  'game.leftTray': 'Left Tray',
  'game.rightTray': 'Right Tray',
  'game.pairsUnit': 'pairs',
  'game.backHome': 'Back to menu',
  'game.rematch': 'Instant Rematch',
  'game.victoryTitle': 'Victory for {name}!',
  'game.drawTitle': 'Exact Draw!',
  'game.finishPairs': 'All pairs on the board have been captured.',
  'game.finishForfeit': 'Technical victory by opponent forfeit.',
  'game.rewardsTitle': 'Rewards earned',
  'game.xpBase': 'Base XP',
  'game.xpBoost': 'Boost Multiplier',
  'game.xpTotal': 'Total XP earned',
  'game.rpTotal': 'Ranking Points (RP)',
  'game.botNoRpHint': 'Bot matches grant 50% XP and do not award RP.',

  // Progresión, niveles y resets
  'progression.levelShort': 'Lv.',
  'progression.resetLabel': 'Reset',
  'progression.readyToReset': 'LEVEL 100 REACHED!',
  'progression.triggerResetBtn': 'ASCEND (RESET)',
  'progression.resetModalTitle': 'Ascension Ceremony',
  'progression.resetModalDesc': 'You will return to Level 1 with 0 XP, earn the [ {nextReset} ] ({tierName}) emblem, and permanently unlock its board visual effects.',
  'progression.confirmReset': 'Confirm Ascension',
  'progression.cancel': 'Cancel',
  'progression.xpRemaining': '{current} / {required} XP',
  'progression.boostActive': 'x{mult} XP Boost active',

  // Títulos de nivel (1..100)
  'ranks.level.beginner.title': 'Beginner',
  'ranks.level.beginner.perk': 'Clean plate and standard XP bar.',
  'ranks.level.advanced.title': 'Advanced',
  'ranks.level.advanced.perk': 'Adds side notches along the XP progress bar.',
  'ranks.level.tactician.title': 'Tactician',
  'ranks.level.tactician.perk': 'Geometric crest behind the level indicator.',
  'ranks.level.master.title': 'Master',
  'ranks.level.master.perk': 'Double metallic avatar border and subtle turn glow.',
  'ranks.level.grandmaster.title': 'Grandmaster',
  'ranks.level.grandmaster.perk': 'Top crown on the plate; pulses gold at Level 100.',

  // Nombres y efectos de los 11 tiers de Reset
  'ranks.reset.aspirant.name': 'Aspirant',
  'ranks.reset.aspirant.effect': 'Clean base aesthetic and standard tile lift shadow.',
  'ranks.reset.elite_1.name': 'Elite I',
  'ranks.reset.elite_1.effect': 'Warm copper rim flash when hovering tiles with the suction cup.',
  'ranks.reset.elite_2.name': 'Elite II',
  'ranks.reset.elite_2.effect': 'Brief silver trail as the tile flips mid-air.',
  'ranks.reset.elite_3.name': 'Elite III',
  'ranks.reset.elite_3.effect': 'Solid golden frame and golden sparks on every matched pair.',
  'ranks.reset.platinum.name': 'Platinum',
  'ranks.reset.platinum.effect': 'Neon turquoise halo around the suction cup on lift.',
  'ranks.reset.emerald.name': 'Emerald',
  'ranks.reset.emerald.effect': 'Green board shockwave when landing a 2+ pair combo.',
  'ranks.reset.sapphire.name': 'Sapphire',
  'ranks.reset.sapphire.effect': 'Electric blue arcs along the score tray when stacking pairs.',
  'ranks.reset.ruby.name': 'Ruby',
  'ranks.reset.ruby.effect': 'Crimson incandescent pulse across your half during your turn.',
  'ranks.reset.amethyst.name': 'Amethyst',
  'ranks.reset.amethyst.effect': 'Violet aura on revealed tiles with mystic particles.',
  'ranks.reset.obsidian.name': 'Obsidian',
  'ranks.reset.obsidian.effect': 'Dark volcanic plate with glowing magma cracks and embers.',
  'ranks.reset.mythic.name': 'Mythic',
  'ranks.reset.mythic.effect': 'Animated prismatic border, rainbow trail, and exclusive match sound.',

  // Vista /ranks (Códice de Progresión)
  'ranks.pageTitle': 'Ranks, Levels & Resets Codex',
  'ranks.pageSubtitle': 'Preview how your name will look as you climb levels, prestige through Resets, and top the leaderboards.',
  'ranks.previewTitle': 'Your Future Plate (Live Previewer)',
  'ranks.selectReset': 'Simulate Reset (0 to 10+)',
  'ranks.selectLevel': 'Simulate Level (1 to 100)',
  'ranks.testSuctionBtn': 'Test Suction',
  'ranks.testSuctionHint': 'Click the tile to inspect this Reset tier glow and flip.',
  'ranks.distanceSame': 'This matches your current rank and level!',
  'ranks.distanceAhead': 'Your current status: Reset {curReset} · Lv. {curLevel} — {diff} levels away from this look.',
  'ranks.distanceBehind': 'You already surpassed this tier (current: Reset {curReset} · Lv. {curLevel}).',
  'ranks.galleryResetsTitle': 'Official Reset Tiers (Prestige)',
  'ranks.galleryLevelsTitle': 'Level Ladder per Cycle (1 to 100 · 82,665 XP)',
  'ranks.galleryRewardsTitle': 'Daily & Weekly Leaderboard Rewards',
  'ranks.dailyRewardsTitle': 'Daily Settlement (00:00 UTC-3)',
  'ranks.weeklyRewardsTitle': 'Weekly Settlement (Monday 00:00 UTC-3)',
  'ranks.minMatchesNote': 'Minimum requirement: 3 online matches in the period. The x2 boost multiplies XP only, never RP.',
  'ranks.badge.DAILY_CHAMP': 'Daily Champion',
  'ranks.badge.WEEKLY_KING': 'Weekly King',
  'ranks.badge.WEEKLY_RUNNER_UP': 'Weekly Runner-Up',

  // Rankings
  'leaderboard.title': 'Competitive Leaderboards',
  'leaderboard.subtitle': 'Short competitive sprints with no annual table: every day and every Monday everyone starts at 0 RP.',
  'leaderboard.dailyTab': 'Daily Ranking',
  'leaderboard.weeklyTab': 'Weekly Ranking',
  'leaderboard.resetsIn': 'Resets in {time}',
  'leaderboard.pendingStage5': 'Live rankings will connect to Supabase in Stage 5. Preview the reward tiers and layout below.',
  'leaderboard.colRank': '#',
  'leaderboard.colPlayer': 'Player',
  'leaderboard.colWins': 'Wins',
  'leaderboard.colRp': 'Points (RP)',

  // Perfil
  'profile.title': 'My Player Profile',
  'profile.statsPlayed': 'Matches',
  'profile.statsWins': 'Wins',
  'profile.statsPairs': 'Pairs Captured',
  'profile.statsStreak': 'Best Streak',

  // Mazos y 27 frutas
  'decks.fruits_classic.name': 'Classic Fruits',
  'decks.fruits_classic.description': '27 crisp vector illustrations inspired by the physical board game.',
  'decks.fruits.apple': 'Apple',
  'decks.fruits.banana': 'Banana',
  'decks.fruits.strawberry': 'Strawberry',
  'decks.fruits.orange': 'Orange',
  'decks.fruits.watermelon': 'Watermelon',
  'decks.fruits.grape': 'Grape',
  'decks.fruits.pineapple': 'Pineapple',
  'decks.fruits.cherry': 'Cherry',
  'decks.fruits.peach': 'Peach',
  'decks.fruits.pear': 'Pear',
  'decks.fruits.lemon': 'Lemon',
  'decks.fruits.lime': 'Lime',
  'decks.fruits.kiwi': 'Kiwi',
  'decks.fruits.mango': 'Mango',
  'decks.fruits.blueberry': 'Blueberry',
  'decks.fruits.coconut': 'Coconut',
  'decks.fruits.avocado': 'Avocado',
  'decks.fruits.plum': 'Plum',
  'decks.fruits.melon': 'Melon',
  'decks.fruits.pomegranate': 'Pomegranate',
  'decks.fruits.raspberry': 'Raspberry',
  'decks.fruits.blackberry': 'Blackberry',
  'decks.fruits.dragonfruit': 'Dragonfruit',
  'decks.fruits.fig': 'Fig',
  'decks.fruits.papaya': 'Papaya',
  'decks.fruits.apricot': 'Apricot',
  'decks.fruits.lychee': 'Lychee'
};

// Extensiones Etapa 3: Multijugador online, lobby, invitación y reconexión
Object.assign(enLocale, {
  'home.createOnlineRoom': 'Create Private Online Room',
  'home.joinByCodeLabel': 'Have a room code?',
  'home.joinByCodePlaceholder': 'e.g. K7M9PQ',
  'home.joinByCodeBtn': 'Join',

  'online.lobbyTitle': 'Private Online Room',
  'online.roomCode': 'Room code',
  'online.copyInvite': 'Copy invite link',
  'online.inviteCopied': 'Link copied!',
  'online.waitingOpponent': 'Waiting for an opponent to join...',
  'online.readyBtn': 'I am Ready',
  'online.cancelReadyBtn': 'Cancel Ready',
  'online.statusReady': 'Ready',
  'online.statusWaiting': 'Getting ready',
  'online.spectatorBanner': 'Room is full: you are watching as a spectator.',
  'online.connecting': 'Connecting to server...',
  'online.reconnecting': 'Reconnecting...',
  'online.connected': 'Online',
  'online.disconnected': 'Disconnected',
  'online.disconnectPause': 'Opponent disconnected · Waiting for reconnection ({seconds}s)...',
  'online.waitingRematch': 'Waiting for opponent to accept rematch...',
  'online.startHint': 'The match starts automatically once both players click "I am Ready".'
});

// Extensiones Etapa 4: Controles de audio y prueba sonora en Códice
Object.assign(enLocale, {
  'audio.mute': 'Mute audio',
  'audio.unmute': 'Unmute audio',
  'ranks.testMatchSound': 'Test Match Sound'
});

// Extensiones Etapa 5: Supabase, vinculación de cuenta, historial y rankings en vivo
Object.assign(enLocale, {
  'profile.protectTitle': 'Protect your cloud progress',
  'profile.protectDesc': 'Link your account in 1 click without losing your level, Resets, or match history.',
  'profile.linkGoogle': 'Link with Google',
  'profile.emailPlaceholder': 'you@email.com',
  'profile.linkEmailBtn': 'Send magic link',
  'profile.emailSent': 'Check your inbox to confirm linking your account.',
  'profile.localOnlyNotice': 'Local-only mode: set PUBLIC_SUPABASE_URL and PUBLIC_SUPABASE_ANON_KEY in apps/web/.env to enable cloud persistence.',
  'profile.boostBanner': 'Active boost ⚡ x{mult} XP · {time} remaining!',
  'profile.eloLabel': 'Competitive Elo',
  'profile.recentMatches': 'Recent Online Matches',
  'profile.noMatchesYet': 'No online matches recorded yet.',
  'profile.outcomeWin': 'Win',
  'profile.outcomeDraw': 'Draw',
  'profile.outcomeLoss': 'Loss',

  'leaderboard.liveBadge': 'Live · Supabase',
  'leaderboard.demoNotice': 'Showing sample data. Configure Supabase in apps/web/.env to load live rankings.',
  'leaderboard.emptyPeriod': 'No scored matches in this period yet. Play an online match to claim #1!',
  'leaderboard.refreshBtn': 'Refresh'
});
