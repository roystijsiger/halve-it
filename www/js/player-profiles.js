class PlayerProfiles {
    constructor() {
        this.avatar = null;
        this.photoRequest = 0;
        this.photoPending = false;
    }

    static localPhoto(avatar) {
        return typeof avatar === 'string' &&
            /^data:image\/(?:jpeg|png|webp);base64,[a-z0-9+/=\r\n]+$/i.test(avatar);
    }

    static avatarElement(player) {
        if (PlayerProfiles.localPhoto(player.avatar)) {
            const image = document.createElement('img');
            image.className = 'player-avatar';
            image.src = player.avatar;
            image.alt = '';
            return image;
        }
        const fallback = document.createElement('span');
        fallback.className = 'player-avatar player-avatar-fallback';
        fallback.setAttribute('aria-hidden', 'true');
        fallback.textContent = player.displayName.trim().charAt(0).toLocaleUpperCase();
        return fallback;
    }

    static async preparePhoto(file) {
        if (!file || !/^image\/(?:jpeg|png|webp|gif|heic|heif)$/i.test(file.type)) {
            throw new Error('Kies een ondersteunde foto, zoals JPEG, PNG of WebP.');
        }
        if (!file.size || file.size > 20 * 1024 * 1024) {
            throw new Error('Kies een foto kleiner dan 20 MB.');
        }
        const url = URL.createObjectURL(file);
        try {
            const image = new Image();
            await new Promise((resolve, reject) => {
                image.onload = resolve;
                image.onerror = () => reject(new Error('Deze foto kan niet worden geopend op dit apparaat.'));
                image.src = url;
            });
            if (!image.naturalWidth || !image.naturalHeight) throw new Error('Deze foto heeft geen geldige afmetingen.');
            const scale = Math.min(1, 256 / Math.max(image.naturalWidth, image.naturalHeight));
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
            canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
            const context = canvas.getContext('2d');
            if (!context) throw new Error('De foto kan niet worden verwerkt op dit apparaat.');
            context.fillStyle = '#ffffff';
            context.fillRect(0, 0, canvas.width, canvas.height);
            context.drawImage(image, 0, 0, canvas.width, canvas.height);
            const photo = canvas.toDataURL('image/jpeg', 0.8);
            if (!PlayerProfiles.localPhoto(photo)) throw new Error('De foto kan niet worden opgeslagen op dit apparaat.');
            return photo;
        } finally {
            URL.revokeObjectURL(url);
        }
    }

    init() {
        document.getElementById('managePlayersBtn').addEventListener('click', () => this.open());
        document.getElementById('closePlayerProfilesBtn').addEventListener('click', () => this.close());
        document.getElementById('playerProfilesModal').addEventListener('click', event => {
            if (event.target.id === 'playerProfilesModal') this.close();
        });
        document.getElementById('playerProfileForm').addEventListener('submit', event => this.save(event));
        document.getElementById('cancelPlayerProfileEditBtn').addEventListener('click', () => this.resetForm());
        ['playerProfileCamera', 'playerProfileGallery'].forEach(id =>
            document.getElementById(id).addEventListener('change', event => this.selectPhoto(event)));
        document.getElementById('removePlayerPhotoBtn').addEventListener('click', () => {
            this.photoRequest++;
            this.photoPending = false;
            this.avatar = null;
            document.getElementById('savePlayerProfileBtn').disabled = false;
            this.renderPhotoPreview();
        });
        document.getElementById('playerProfileList').addEventListener('click', event => {
            const button = event.target.closest('button[data-profile-action]');
            if (!button) return;
            if (button.dataset.profileAction === 'progress') {
                this.close();
                window.dartLabGamificationUI.open(button.dataset.profileId).catch(error => {
                    console.error('Spelersvoortgang kon niet worden geladen:', error);
                    showToast('Spelersvoortgang kon niet worden geladen.', 'error');
                });
            }
            if (button.dataset.profileAction === 'edit') this.edit(button.dataset.profileId);
            if (button.dataset.profileAction === 'delete') this.remove(button.dataset.profileId);
        });
    }

    open() {
        this.resetForm();
        this.render();
        document.getElementById('playerProfilesModal').classList.add('active');
    }

    close() {
        document.getElementById('playerProfilesModal').classList.remove('active');
        this.resetForm();
    }

    render() {
        const list = document.getElementById('playerProfileList');
        list.replaceChildren();
        PlayerNames.profiles.forEach(profile => {
            const row = document.createElement('div');
            row.className = 'player-profile-row';
            const identity = document.createElement('span');
            identity.className = 'player-profile-identity';
            const name = document.createElement('span');
            name.textContent = `${profile.displayName}${profile.kind === 'guest' ? ' · gast' : ''}`;
            identity.append(PlayerProfiles.avatarElement(profile), name);
            const actions = document.createElement('span');
            actions.className = 'player-profile-actions';
            ['progress', 'edit', 'delete'].forEach(action => {
                const button = document.createElement('button');
                button.type = 'button';
                button.className = action === 'delete' ? 'btn-reset' : 'btn-secondary';
                button.dataset.profileAction = action;
                button.dataset.profileId = profile.id;
                button.textContent = action === 'progress'
                    ? 'Voortgang' : action === 'edit' ? 'Bewerk' : 'Verwijder';
                actions.appendChild(button);
            });
            row.append(identity, actions);
            list.appendChild(row);
        });
        if (!PlayerNames.profiles.length) {
            const empty = document.createElement('p');
            empty.textContent = 'Nog geen spelersprofielen. Je kunt tijdens het spel ook als gast spelen.';
            list.appendChild(empty);
        }
    }

    edit(id) {
        const profile = PlayerNames.profiles.find(item => item.id === id);
        if (!profile) return;
        this.editingId = id;
        document.getElementById('playerProfileName').value = profile.displayName;
        this.photoRequest++;
        this.photoPending = false;
        this.avatar = profile.avatar || null;
        document.getElementById('savePlayerProfileBtn').disabled = false;
        this.renderPhotoPreview();
        document.getElementById('savePlayerProfileBtn').textContent = 'Profiel opslaan';
        document.getElementById('cancelPlayerProfileEditBtn').hidden = false;
        document.getElementById('playerProfileName').focus();
    }

    async save(event) {
        event.preventDefault();
        const name = document.getElementById('playerProfileName').value;
        if (this.photoPending) {
            showToast('Wacht tot de foto is verwerkt.', 'error');
            return;
        }
        const avatar = this.avatar;
        try {
            if (this.editingId) await PlayerNames.updateProfile(this.editingId, { displayName: name, avatar });
            else await PlayerNames.createProfile(name, avatar);
            this.resetForm();
            this.render();
            window.dispatchEvent(new Event('playerprofileschanged'));
            showToast('Spelersprofiel opgeslagen.');
        } catch (error) {
            console.error('Kon spelersprofiel niet opslaan:', error);
            showToast(error.message || 'Spelersprofiel kon niet worden opgeslagen.', 'error');
        }
    }

    async selectPhoto(event) {
        const input = event.target;
        const file = input.files && input.files[0];
        input.value = '';
        if (!file) return;
        const request = ++this.photoRequest;
        this.photoPending = true;
        document.getElementById('savePlayerProfileBtn').disabled = true;
        try {
            const photo = await PlayerProfiles.preparePhoto(file);
            if (request !== this.photoRequest) return;
            this.avatar = photo;
            this.renderPhotoPreview();
        } catch (error) {
            if (request !== this.photoRequest) return;
            console.error('Profielfoto kon niet worden verwerkt:', error);
            showToast(error.message || 'Profielfoto kon niet worden verwerkt.', 'error');
        } finally {
            if (request === this.photoRequest) {
                this.photoPending = false;
                document.getElementById('savePlayerProfileBtn').disabled = false;
            }
        }
    }

    renderPhotoPreview() {
        const preview = document.getElementById('playerProfilePhotoPreview');
        preview.replaceChildren();
        if (PlayerProfiles.localPhoto(this.avatar)) {
            const image = PlayerProfiles.avatarElement({ avatar: this.avatar, displayName: '' });
            image.alt = 'Voorbeeld van de profielfoto';
            preview.appendChild(image);
        } else {
            preview.textContent = this.avatar
                ? 'De bestaande avatar-URL blijft bewaard totdat je een foto kiest of verwijdert.'
                : 'Nog geen profielfoto.';
        }
        document.getElementById('removePlayerPhotoBtn').hidden = !this.avatar;
    }

    async remove(id) {
        const profile = PlayerNames.profiles.find(item => item.id === id);
        if (!profile || !confirm(`Profiel "${profile.displayName}" verwijderen? De carrière wordt verwijderd; bestaande spelgegevens blijven bewaard.`)) return;
        try {
            await PlayerNames.deleteProfile(id);
            this.resetForm();
            this.render();
            window.dispatchEvent(new Event('playerprofileschanged'));
            showToast('Spelersprofiel verwijderd.');
        } catch (error) {
            console.error('Kon spelersprofiel niet verwijderen:', error);
            showToast(error.message || 'Spelersprofiel kon niet worden verwijderd.', 'error');
        }
    }

    resetForm() {
        this.photoRequest++;
        this.photoPending = false;
        this.avatar = null;
        this.editingId = null;
        document.getElementById('playerProfileForm').reset();
        document.getElementById('savePlayerProfileBtn').textContent = 'Profiel toevoegen';
        document.getElementById('savePlayerProfileBtn').disabled = false;
        document.getElementById('cancelPlayerProfileEditBtn').hidden = true;
        this.renderPhotoPreview();
    }
}

if (typeof window !== 'undefined') window.PlayerProfiles = PlayerProfiles;
