const Caller = {
    storageKey: 'callerSoundEnabled',
    enabled: true,
    audio: null,
    store: null,
    playback: Promise.resolve(),
    finishPlayback: null,

    async initialize(store) {
        this.store = store;
        await this.loadSetting();
    },

    async loadSetting() {
        if (!this.store) return;
        const setting = await this.store.get('settings', this.storageKey);
        this.enabled = setting ? setting.value !== 'false' : true;
        const toggle = document.getElementById('callerSoundEnabled');
        if (toggle) toggle.checked = this.enabled;
        if (!this.enabled) this.stop();
    },

    init() {
        const toggle = document.getElementById('callerSoundEnabled');
        if (!this.store) this.enabled = localStorage.getItem(this.storageKey) !== 'false';
        toggle.checked = this.enabled;
        toggle.addEventListener('change', () => {
            this.enabled = toggle.checked;
            if (this.store) {
                this.store.put('settings', { key: this.storageKey, value: String(this.enabled) }).catch(error => {
                    console.error('Caller-instelling kon niet worden opgeslagen:', error);
                    showToast('Caller-instelling kon niet worden opgeslagen.', 'error');
                });
            } else {
                localStorage.setItem(this.storageKey, String(this.enabled));
            }
            if (!this.enabled) this.stop();
        });
    },

    stop() {
        if (this.audio) {
            this.audio.pause();
            this.audio = null;
        }
        if (this.finishPlayback) {
            this.finishPlayback();
            this.finishPlayback = null;
        }
    },

    whenFinished() {
        return this.playback;
    },

    play(files) {
        this.stop();
        if (!this.enabled || files.length === 0) return;

        const audio = new Audio();
        this.audio = audio;
        this.playback = new Promise(resolve => { this.finishPlayback = resolve; });
        let index = 0;
        const finish = () => {
            if (this.audio !== audio) return;
            this.audio = null;
            this.finishPlayback();
            this.finishPlayback = null;
        };
        const fail = error => {
            if (this.audio !== audio) return;
            console.error('Caller-geluid afspelen mislukt:', error);
            finish();
        };
        const playNext = () => {
            if (this.audio !== audio) return;
            if (index >= files.length) {
                finish();
                return;
            }
            audio.src = `audio/callers/default/${files[index++]}.mp3`;
            try {
                const playback = audio.play();
                if (playback) playback.catch(fail);
            } catch (error) {
                fail(error);
            }
        };
        audio.addEventListener('ended', playNext);
        audio.addEventListener('error', () => fail(new Error(`Caller-geluid laden mislukt: ${audio.src}`)));
        playNext();
    },

    start(score) {
        this.play(score === undefined ? ['gameon'] : ['gameon', String(score)]);
    },

    score(points, winner = false) {
        if (!Number.isInteger(points) || points < 0 || points > 180) {
            throw new RangeError('Caller-score moet een geheel getal van 0 t/m 180 zijn.');
        }
        this.play(winner ? [String(points), 'gewonnen'] : [String(points)]);
    }
};
