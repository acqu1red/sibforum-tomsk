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
    function photoButton(photo, i) {
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('aria-label', 'Открыть фото ' + (i + 1));
      const img = new Image();
      img.src = mediaUrl(photo.preview) || mediaUrl(photo.src);
      img.alt = photo.alt || '';
      img.loading = 'lazy';
      img.decoding = 'async';
      button.append(img);
      button.onclick = () => showPhoto(i);
      return button;
    }
    const featuredCount = 3;
    gallery.append(...photos.slice(0, featuredCount).map(photoButton));
    const allPhotos = document.querySelector('[data-gallery-all]');
    const morePhotos = allPhotos.querySelector('[data-gallery-more-items]');
    allPhotos.hidden = photos.length <= featuredCount;
    allPhotos.querySelector('summary').textContent = 'Все фотографии (' + photos.length + ')';
    morePhotos.replaceChildren();
    function loadMorePhotos() {
      if (!allPhotos.open || morePhotos.childElementCount) return;
      morePhotos.append(...photos.slice(featuredCount).map((photo, i) => photoButton(photo, i + featuredCount)));
    }
    allPhotos.ontoggle = loadMorePhotos;
    loadMorePhotos();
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
    function videoButton(video) {
      const play = document.createElement('button');
      play.type = 'button';
      play.className = 'forum-video-preview';
      const title = video.title || 'Видеоролик о Томской области';
      if (video.label) play.setAttribute('aria-label', video.label);
      const poster = mediaUrl(video.poster);
      const cover = document.createElement('span');
      cover.className = 'forum-video-cover';
      if (poster) {
        const preview = new Image();
        preview.alt = '';
        preview.src = poster;
        preview.loading = 'lazy';
        preview.width = 640;
        preview.height = 360;
        cover.append(preview);
      }
      const icon = document.createElement('span');
      icon.className = 'forum-video-play';
      icon.textContent = '▶';
      icon.setAttribute('aria-hidden', 'true');
      cover.append(icon);
      const caption = document.createElement('span');
      caption.className = 'forum-video-caption';
      caption.textContent = title;
      play.append(cover, caption);
      play.onclick = function () {
        const player = document.createElement('video');
        const source = mediaUrl(video.src);
        player.controls = player.playsInline = player.autoplay = true;
        player.setAttribute('controlslist', 'nodownload noremoteplayback');
        player.disableRemotePlayback = true;
        if (poster) player.poster = poster;
        player.oncontextmenu = event => event.preventDefault();
        open(player, title, '');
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
        function startNative() {
          if (!isCurrent()) return;
          if (!player.canPlayType('application/vnd.apple.mpegurl')) {
            showError();
            return;
          }
          player.src = source;
          player.play().catch(() => {});
        }
        player.addEventListener('error', showError, { once: true });
        if (!window.MediaSource && !window.ManagedMediaSource) {
          startNative();
          return;
        }
        loadHls().then(Hls => {
          if (!isCurrent()) return;
          if (!Hls || !Hls.isSupported()) {
            startNative();
            return;
          }
          hls = new Hls({ enableWorker: false });
          hls.on(Hls.Events.ERROR, (_, data) => { if (data.fatal) showError(); });
          hls.loadSource(source);
          hls.attachMedia(player);
          player.play().catch(() => {});
        }).catch(startNative);
      };
      return play;
    }
    const card = document.querySelector('#event-video .promtour-event-body');
    const videos = (media.videos || (media.video ? [media.video] : [])).filter(video => mediaUrl(video.src));
    if (card && videos.length) {
      const previews = document.createElement('div');
      previews.className = 'forum-video-previews';
      previews.append(...videos.map(videoButton));
      card.append(previews);
    }
  };
})();
