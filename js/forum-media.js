(function () {
  'use strict';
  function mediaUrl(value) {
    if (!value) return '';
    try {
      const url = new URL(value, location.href);
      return url.protocol === 'https:' || url.origin === location.origin ? url.href : '';
    } catch { return ''; }
  }
  let hlsScript;
  function loadHls() {
    if (!hlsScript) {
      hlsScript = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = '/js/vendor/hls-1.7.4.light.min.js';
        script.onload = () => resolve(window.Hls);
        script.onerror = () => {
          hlsScript = null;
          script.remove();
          reject(new Error('HLS player unavailable'));
        };
        document.head.append(script);
      });
    }
    return hlsScript;
  }

  window.renderForumMedia = function (media) {
    const gallery = document.querySelector('[data-gallery-items]');
    const dialog = document.querySelector('[data-media-dialog]');
    const screen = dialog.querySelector('[data-media-screen]');
    const previous = dialog.querySelector('[data-prev]');
    const next = dialog.querySelector('[data-next]');
    const status = dialog.querySelector('[data-media-count]');
    const photos = (media.photos || []).filter(p => mediaUrl(p.src));
    let index = 0;
    let stopVideo;
    function clearVideo() {
      if (stopVideo) {
        stopVideo();
        stopVideo = null;
      }
    }
    function open(content, label, count) {
      clearVideo();
      screen.replaceChildren(content);
      dialog.setAttribute('aria-label', label);
      status.textContent = count;
      previous.hidden = next.hidden = !count || photos.length < 2;
      if (!dialog.open) dialog.showModal();
    }
    function showPhoto(i) {
      index = (i + photos.length) % photos.length;
      const photo = photos[index];
      const img = new Image();
      img.src = mediaUrl(photo.src);
      img.alt = photo.alt || 'Фото форума ' + (index + 1);
      open(img, img.alt, (index + 1) + ' / ' + photos.length);
    }
    gallery.replaceChildren();
    document.querySelector('[data-gallery-pending]').hidden = photos.length > 0;
    photos.slice(0, 3).forEach(function (photo, i) {
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('aria-label', 'Открыть фото ' + (i + 1));
      const img = new Image();
      img.src = mediaUrl(photo.preview) || mediaUrl(photo.src);
      img.alt = photo.alt || '';
      img.loading = 'lazy';
      button.append(img);
      button.onclick = () => showPhoto(i);
      gallery.append(button);
    });
    previous.onclick = () => showPhoto(index - 1);
    next.onclick = () => showPhoto(index + 1);
    dialog.onkeydown = function (e) {
      if (previous.hidden) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        showPhoto(index + (e.key === 'ArrowRight' ? 1 : -1));
      }
    };
    dialog.querySelector('[data-media-close]').onclick = () => dialog.close();
    dialog.onclose = () => {
      if (!dialog.open) {
        clearVideo();
        screen.replaceChildren();
      }
    };
    const card = document.querySelector('#event-video .promtour-event-body');
    const video = media.video;
    if (!card || !video || !mediaUrl(video.src)) return;
    const play = document.createElement('button');
    play.type = 'button';
    play.className = 'forum-video-preview';
    play.setAttribute('aria-label', 'Смотреть видеоролик о Томской области');
    const preview = new Image();
    preview.alt = '';
    preview.src = mediaUrl(video.poster);
    preview.loading = 'lazy';
    preview.width = 640;
    preview.height = 360;
    const icon = document.createElement('span');
    icon.textContent = '▶';
    icon.setAttribute('aria-hidden', 'true');
    play.append(preview, icon);
    play.onclick = function () {
      const player = document.createElement('video');
      const source = mediaUrl(video.src);
      player.controls = player.playsInline = player.autoplay = true;
      player.setAttribute('controlslist', 'nodownload noremoteplayback');
      player.disableRemotePlayback = true;
      player.poster = preview.src;
      player.oncontextmenu = event => event.preventDefault();
      open(player, play.getAttribute('aria-label'), '');
      let hls;
      const isCurrent = () => dialog.open && screen.contains(player);
      stopVideo = () => {
        if (hls) hls.destroy();
        player.pause();
        player.removeAttribute('src');
        player.load();
      };
      function showError() {
        if (!isCurrent()) return;
        clearVideo();
        const error = document.createElement('p');
        error.setAttribute('role', 'alert');
        error.textContent = 'Не удалось воспроизвести ролик. Попробуйте открыть его снова.';
        screen.replaceChildren(error);
      }
      player.addEventListener('error', showError, { once: true });
      if (player.canPlayType('application/vnd.apple.mpegurl')) {
        player.src = source;
        return;
      }
      loadHls().then(Hls => {
        if (!isCurrent()) return;
        if (!Hls || !Hls.isSupported()) {
          showError();
          return;
        }
        hls = new Hls({ enableWorker: false });
        hls.on(Hls.Events.ERROR, (_, data) => { if (data.fatal) showError(); });
        hls.loadSource(source);
        hls.attachMedia(player);
      }).catch(showError);
    };
    card.append(play);
  };
})();
