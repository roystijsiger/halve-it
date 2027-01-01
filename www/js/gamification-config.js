/* Shared, data-only configuration for offline progression. */

const DartLabGamificationConfig = (() => {
    const XP = Object.freeze({
        levelBase: 100,
        levelGrowth: 1.12,
        bossBattleFullXpDarts: 15,
        towerClimbFullXpDarts: 15,
        comboRushFullXpDarts: 15,
        sniperFullXpDarts: 15,
        captureBoardFullXpDarts: 15,
        treasureHuntFullXpDarts: 15,
        timeAttackFullXpDarts: 15,
        sessionCompletion: Object.freeze({
            x01: 30,
            'half-it': 25,
            'pro-practice': 20,
            'checkout-trainer': 15,
            survival: 20,
            'boss-battle': 20,
            'tower-climb': 20,
            'combo-rush': 20,
            sniper: 20,
            'capture-board': 20,
            'treasure-hunt': 20,
            'time-attack': 20
        }),
        missionCompletion: 35,
        personalRecord: 15,
        streakMilestone: 20
    });

    const ACHIEVEMENTS = [];
    function addSeries(metric, title, description, targets, category, icon, options = {}) {
        targets.forEach((target, index) => ACHIEVEMENTS.push(Object.freeze({
            id: `${metric}-${target}`,
            name: `${title} ${index + 1}`,
            description: description(target),
            metric,
            target,
            category,
            icon,
            rarity: index > 2 ? 'rare' : index > 0 ? 'uncommon' : 'common',
            xpReward: 20 + index * 15,
            hidden: options.hidden === true && index === targets.length - 1
        })));
    }

    addSeries('sessionsCompleted', 'Aan de oche', count => `Voltooi ${count} spellen.`, [1, 10, 50, 100, 250], 'games', '🎯');
    addSeries('trainingSessions', 'Gericht trainen', count => `Voltooi ${count} trainingssessies.`, [1, 10, 25, 50], 'training', '🧠');
    addSeries('bob27Completed', "Bob's 27", count => `Voltooi ${count} keer Bob's 27 volgens de standaardregels.`, [1, 10, 50], 'training', '🎯');
    addSeries('survivalBest', 'Overlever', count => `Haal ${count} opdrachten in één Survival-spel.`, [5, 10, 25], 'arcade', '❤️');
    addSeries('bossesDefeated', 'Baas verslagen', count => `Versla ${count} baasgevecht(en).`, [1, 10, 50, 100], 'arcade', '⚔️');
    addSeries('distinctBossesDefeated', 'Baasverzamelaar', count => `Versla ${count} verschillende bazen.`, [5], 'arcade', '🏆');
    addSeries('towerBestFloor', 'Torenspits', count => `Bereik verdieping ${count} in Tower Climb.`, [10, 25, 50], 'arcade', '🏰');
    addSeries('comboBestMultiplier', 'Combo koning', count => `Bereik een ${count}x combo in Combo Rush.`, [3, 5], 'arcade', '🔥');
    addSeries('sniperPerfectSessions', 'Scherpschutter', count => `Voltooi ${count} Sniper-spel(len) met alle doelen in één pijl.`, [1, 10], 'arcade', '🎯');
    addSeries('captureBoardWins', 'Gebiedsveroveraar', count => `Win ${count} potje(s) Capture the Board.`, [1, 10], 'arcade', '🏴');
    addSeries('treasureHuntClears', 'Schatzoeker', count => `Vind alle schatten in ${count} spel(len) Treasure Hunt.`, [1, 10], 'arcade', '💎');
    addSeries('timeAttackBest', 'Tegen de klok', count => `Raak ${count} doelen in één potje Time Attack.`, [5, 15], 'arcade', '⏱️');
    addSeries('visits', 'Beurten maken', count => `Registreer ${count} beurten.`, [25, 100, 500, 1000], 'games', '📋');
    addSeries('maximums', 'Maximum!', count => Scopecount(count, 'bezoek(en) van 180'), [1, 5, 20], 'scoring', '💯', { hidden: true });
    addSeries('checkouts', 'Uitgegooid', count => `Maak ${count} checkout(s) in X01.`, [1, 10, 25, 100], 'x01', '🚪');
    addSeries('doubles', 'Dubbel raak', count => `Raak ${count} dubbels met individueel geregistreerde pijlen.`, [10, 100, 500], 'accuracy', '🎯');
    addSeries('triples', 'Triple dreiging', count => `Raak ${count} triples met individueel geregistreerde pijlen.`, [10, 100, 500], 'accuracy', '🔥');
    addSeries('trainingDays', 'Consistent', count => TrainDays(count), [3, 7, 30, 100], 'streaks', '📅');
    addSeries('x01Wins', 'X01-winnaar', count => `Win ${count} X01-wedstrijd(en).`, [1, 10, 50], 'x01', '🏆');
    addSeries('advancedBotWins', 'Botverslager', count => `Versla ${count} Advanced of Professional bot(s) in X01.`, [1, 10], 'x01', '🤖');
    addSeries('ghostWins', 'Sneller dan jezelf', count => `Versla ${count} keer je eerdere X01-leg.`, [1, 10], 'x01', '👻');
    addSeries('halfItBestScore', 'Half-It-score', score => `Behaal ${score} punten of meer in Half-It.`, [100, 250, 500], 'half-it', '⭐');
    addSeries('score100Plus', 'Ton-plus', count => RegVisits(count, '100+'), [10, 100, 500], 'scoring', '💯');
    addSeries('score140Plus', 'Hoge scores', count => RegVisits(count, '140+'), [5, 25, 100], 'scoring', '🚀');
    addSeries('missionsCompleted', 'Missie volbracht', count => `Voltooi ${count} missie(s).`, [1, 10, 50], 'missions', '🧭');
    addSeries('recordsImproved', 'Persoonlijk record', count => `Verbeter ${count} persoonlijk(e) record(s).`, [1, 10], 'records', '📈');
    addSeries('highestCheckout', 'Grote finish', score => `Checkout vanaf ${score} of hoger.`, [100, 140, 170], 'x01', '🧮', { hidden: true });

    [
        ['cosmeticMaximums', 1, '180 Club', 'Gooi je eerste 180.', 'scoring', '💯', 'rare'],
        ['bullseyes', 50, 'Bullseye Classic', 'Raak 50 keer de bullseye met geregistreerde pijlen.', 'accuracy', '🎯', 'rare'],
        ['legs501', 10, '501 Club', 'Win 10 legs van 501.', 'x01', '🏆', 'common'],
        ['triple20s', 250, 'Triple Twenty', 'Raak 250 keer de T20 met geregistreerde pijlen.', 'accuracy', '🎯', 'rare'],
        ['verified170', 1, 'Big Fish 170', 'Gooi een 170-checkout met drie geregistreerde pijlen.', 'x01', '🐟', 'legendary'],
        ['nineDarters', 1, 'Nine Darter', 'Gooi een geldige 9-darter met geregistreerde pijlen.', 'x01', '🎯', 'legendary'],
        ['cosmeticCheckouts', 100, 'Double Out', 'Voltooi 100 double-out checkouts.', 'x01', '🚪', 'epic'],
        ['matchWins', 25, 'Game Shot', 'Win 25 wedstrijden.', 'games', '🏆', 'epic'],
        ['cosmeticTrainingSessions', 50, 'Flight School', 'Voltooi 50 trainingssessies.', 'training', '🧠', 'rare'],
        ['trainingStreak', 10, 'Oche Club', 'Train op 10 opeenvolgende dagen.', 'streaks', '📅', 'rare'],
        ['shanghais', 1, 'Shanghai', 'Raak single, double en triple van hetzelfde nummer in één geregistreerde beurt.', 'accuracy', '🎯', 'epic']
    ].forEach(([metric, target, name, description, category, icon, rarity]) => ACHIEVEMENTS.push(Object.freeze({
        id: `${metric}-${target}`, metric, target, name, description, category, icon,
        rarity, xpReward: 0, hidden: false, cosmetic: true
    })));

    const DAILY_MISSIONS = Object.freeze([
        mission('daily-session', 'Aan de slag', 'Voltooi een spel naar keuze.', 'complete_sessions', 1, 15),
        mission('daily-practice', 'Trainingsmoment', 'Voltooi een trainingssessie.', 'complete_training', 1, 15),
        mission('daily-visits', 'Beurten draaien', 'Registreer {target} beurten in voltooide spellen.', 'visits', 12, 20),
        mission('daily-100', 'Drie cijfers', 'Scoor vandaag {target} beurten van {threshold} of meer.', 'score_visits', 5, 20, { threshold: 100 }),
        mission('daily-140', 'Hoge worpen', 'Scoor vandaag {target} beurten van {threshold} of meer.', 'score_visits', 2, 25, { threshold: 140 }),
        mission('daily-half-it', 'Half-It', 'Voltooi een potje Half-It.', 'game_sessions', 1, 20, { gameMode: 'half-it' }),
        mission('daily-x01', 'X01', 'Voltooi een potje X01.', 'game_sessions', 1, 20, { gameMode: 'x01' }),
        mission('daily-pro', 'Practice Like a Pro', 'Voltooi een Pro Practice-oefening.', 'game_sessions', 1, 20, { gameMode: 'pro-practice' }),
        mission('daily-survival', 'Overleven', 'Speel een potje Survival tot je levens op zijn.', 'game_sessions', 1, 20, { gameMode: 'survival' }),
        mission('daily-boss', 'Baasgevecht', 'Versla een baas.', 'boss_wins', 1, 25, { gameMode: 'boss-battle' }),
        mission('daily-tower', 'Klimmer', 'Bereik verdieping {threshold} in Tower Climb.', 'tower_floor', 1, 25, { gameMode: 'tower-climb', threshold: 10 }),
        mission('daily-combo', 'Combo oefenen', 'Voltooi een potje Combo Rush.', 'game_sessions', 1, 20, { gameMode: 'combo-rush' }),
        mission('daily-sniper', 'Scherp mikken', 'Voltooi een potje Sniper.', 'game_sessions', 1, 20, { gameMode: 'sniper' }),
        mission('daily-capture', 'Terrein winnen', 'Voltooi een potje Capture the Board.', 'game_sessions', 1, 20, { gameMode: 'capture-board' }),
        mission('daily-treasure', 'Schatten zoeken', 'Voltooi een potje Treasure Hunt.', 'game_sessions', 1, 20, { gameMode: 'treasure-hunt' }),
        mission('daily-time-attack', 'Tegen de klok', 'Voltooi een potje Time Attack.', 'game_sessions', 1, 20, { gameMode: 'time-attack' }),
        mission('daily-checkout', 'Checkout Trainer', 'Beantwoord vandaag {target} checkoutvragen goed.', 'checkout_answers', 5, 20),
        mission('daily-checkouts', 'Deur dicht', 'Maak een checkout in X01.', 'checkouts', 1, 25),
        mission('daily-wins', 'Winst pakken', 'Win een X01-wedstrijd.', 'x01_wins', 1, 25),
        mission('daily-bot', 'Passende tegenstand', 'Win van een Adaptive X01-bot.', 'adaptive_bot_wins', 1, 25, { gameMode: 'x01' }),
        mission('daily-180', 'Maximum', 'Scoor {target} beurt(en) van {threshold}.', 'score_visits', 1, 35, { threshold: 180 }),
        mission('daily-doubles', 'Dubbeltraining', 'Raak {target} dubbels met individueel ingevoerde pijlen.', 'double_hits', 5, 20, { requiresDetailedDarts: true }),
        mission('daily-triples', 'Tripletraining', 'Raak {target} triples met individueel ingevoerde pijlen.', 'triple_hits', 5, 20, { requiresDetailedDarts: true }),
        mission('daily-record', 'Eigen grens', 'Verbeter een persoonlijk record.', 'records_improved', 1, 25)
    ]);

    const WEEKLY_MISSIONS = Object.freeze([
        mission('weekly-sessions', 'Regelmaat', 'Voltooi {target} spellen.', 'complete_sessions', 5, 60),
        mission('weekly-training', 'Trainingsweek', 'Voltooi {target} trainingssessies.', 'complete_training', 3, 60),
        mission('weekly-visits', 'Kilometers maken', 'Registreer {target} beurten.', 'visits', 100, 70),
        mission('weekly-100', 'Tonmachine', 'Scoor {target} beurten van {threshold} of meer.', 'score_visits', 30, 70, { threshold: 100 }),
        mission('weekly-140', 'Kracht zetten', 'Scoor {target} beurten van {threshold} of meer.', 'score_visits', 10, 75, { threshold: 140 }),
        mission('weekly-half-it', 'Half-It week', 'Voltooi {target} potje(s) Half-It.', 'game_sessions', 3, 65, { gameMode: 'half-it' }),
        mission('weekly-x01', 'X01 week', 'Voltooi {target} potje(s) X01.', 'game_sessions', 3, 65, { gameMode: 'x01' }),
        mission('weekly-pro', 'Pro in training', 'Voltooi {target} Pro Practice-oefeningen.', 'game_sessions', 5, 70, { gameMode: 'pro-practice' }),
        mission('weekly-survival', 'Survivalweek', 'Voltooi {target} potje(s) Survival.', 'game_sessions', 3, 70, { gameMode: 'survival' }),
        mission('weekly-boss', 'Bazenjager', 'Versla {target} bazen.', 'boss_wins', 3, 75, { gameMode: 'boss-battle' }),
        mission('weekly-tower', 'Hogerop', 'Bereik verdieping {threshold} in Tower Climb.', 'tower_floor', 1, 75, { gameMode: 'tower-climb', threshold: 25 }),
        mission('weekly-combo', 'Comboweek', 'Voltooi {target} potjes Combo Rush.', 'game_sessions', 3, 70, { gameMode: 'combo-rush' }),
        mission('weekly-sniper', 'Precisieweek', 'Voltooi {target} potjes Sniper.', 'game_sessions', 3, 70, { gameMode: 'sniper' }),
        mission('weekly-capture', 'Gebiedsweek', 'Voltooi {target} potjes Capture the Board.', 'game_sessions', 3, 70, { gameMode: 'capture-board' }),
        mission('weekly-treasure', 'Schattenweek', 'Voltooi {target} potjes Treasure Hunt.', 'game_sessions', 3, 70, { gameMode: 'treasure-hunt' }),
        mission('weekly-time-attack', 'Tijdrit', 'Voltooi {target} potjes Time Attack.', 'game_sessions', 3, 70, { gameMode: 'time-attack' }),
        mission('weekly-checkout', 'Checkout routine', 'Beantwoord {target} checkoutvragen goed.', 'checkout_answers', 25, 70),
        mission('weekly-checkouts', 'Finishers', 'Maak {target} checkouts in X01.', 'checkouts', 5, 75),
        mission('weekly-wins', 'Winnende week', 'Win {target} X01-wedstrijd(en).', 'x01_wins', 3, 75),
        mission('weekly-bot', 'Tegenstand gezocht', 'Win {target} keer van een Adaptive X01-bot.', 'adaptive_bot_wins', 3, 75, { gameMode: 'x01' }),
        mission('weekly-maximums', 'Meerdere maxima', 'Scoor {target} beurt(en) van {threshold}.', 'score_visits', 3, 90, { threshold: 180 }),
        mission('weekly-doubles', 'Dubbelzeker', 'Raak {target} dubbels met individueel ingevoerde pijlen.', 'double_hits', 30, 70, { requiresDetailedDarts: true }),
        mission('weekly-triples', 'Triplejager', 'Raak {target} triples met individueel ingevoerde pijlen.', 'triple_hits', 30, 70, { requiresDetailedDarts: true }),
        mission('weekly-records', 'Recordweek', 'Verbeter {target} persoonlijke records.', 'records_improved', 2, 80)
    ]);

    function mission(id, title, description, objective, target, xpReward, options = {}) {
        return Object.freeze({
            id,
            title,
            description,
            objective,
            target,
            xpReward,
            gameMode: options.gameMode || null,
            threshold: options.threshold || null,
            requiresDetailedDarts: options.requiresDetailedDarts === true
        });
    }

    function Scopecount(count, label) {
        return `Scoor ${count} ${label}.`;
    }

    function TrainDays(count) {
        return `Train op ${count} verschillende dagen.`;
    }

    function RegVisits(count, score) {
        return `Scoor ${count} beurten van ${score} of hoger.`;
    }

    const UNLOCKABLES = Object.freeze([
        unlockable('title-starter', 'Nieuwkomer', 'title', { level: 2 }),
        unlockable('title-practice', 'Trainingsbeest', 'title', { achievement: 'trainingSessions-10' }),
        unlockable('title-finisher', 'Finisher', 'title', { achievement: 'checkouts-10' }),
        unlockable('title-regular', 'Vaste waarde', 'title', { streak: 7 }),
        unlockable('title-veteran', 'Dartveteraan', 'title', { level: 15 }),
        unlockable('title-legend', 'Dartlegende', 'title', { level: 30 }),
        unlockable('badge-first-180', 'Eerste 180', 'badge', { achievement: 'maximums-1' }),
        unlockable('badge-high-scorer', 'Hoge scorer', 'badge', { achievement: 'score140Plus-25' }),
        unlockable('badge-double', 'Dubbel raak', 'badge', { achievement: 'doubles-100' }),
        unlockable('badge-triple', 'Triple dreiging', 'badge', { achievement: 'triples-100' }),
        unlockable('badge-x01-winner', 'X01-winnaar', 'badge', { achievement: 'x01Wins-10' }),
        unlockable('badge-half-it', 'Half-It specialist', 'badge', { achievement: 'halfItBestScore-250' }),
        unlockable('badge-mission', 'Missievoltooier', 'badge', { achievement: 'missionsCompleted-10' }),
        unlockable('badge-streak', 'Streakhouder', 'badge', { streak: 30 }),
        unlockable('badge-record', 'Recordbreker', 'badge', { achievement: 'recordsImproved-10' })
    ]);

    function unlockable(id, name, type, requirement) {
        return Object.freeze({ id, name, type, requirement: Object.freeze(requirement) });
    }

    function xpForLevel(level) {
        return Math.max(1, Math.round(XP.levelBase * Math.pow(XP.levelGrowth, level - 1)));
    }

    function levelFromXp(totalXp) {
        if (!Number.isSafeInteger(totalXp) || totalXp < 0) {
            throw new RangeError('Totale XP moet een niet-negatief veilig geheel getal zijn.');
        }
        let remaining = totalXp;
        let level = 1;
        let required = xpForLevel(level);
        while (remaining >= required) {
            remaining -= required;
            level++;
            required = xpForLevel(level);
        }
        return { level, currentLevelXp: remaining, nextLevelXp: required };
    }

    return Object.freeze({
        XP,
        ACHIEVEMENTS: Object.freeze(ACHIEVEMENTS),
        DAILY_MISSIONS,
        WEEKLY_MISSIONS,
        UNLOCKABLES,
        xpForLevel,
        levelFromXp
    });
})();

if (typeof window !== 'undefined') window.DartLabGamificationConfig = DartLabGamificationConfig;
if (typeof module !== 'undefined' && module.exports) module.exports = DartLabGamificationConfig;
