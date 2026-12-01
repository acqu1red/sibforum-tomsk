(function () {
  'use strict';
  function mediaUrl(value) {
    if (!value) return '';
    try {
      const url = new URL(value, location.href);
      return url.protocol === 'https:' || url.origin === location.origin ? url.href : '';
    } catch { return ''; }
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
    function open(content, label, count) {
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
    dialog.onclose = () => { if (!dialog.open) screen.replaceChildren(); };
    const card = document.querySelector('#event-video .promtour-event-body');
    const video = media.video;
    if (!card || !video || !mediaUrl(video.src)) return;
    const play = document.createElement('button');
    play.type = 'button';
    play.className = 'forum-video-preview';
    play.setAttribute('aria-label', 'Смотреть видеоролик о Томской области');
    const preview = document.createElement('video');
    preview.preload = 'metadata';
    preview.muted = preview.playsInline = true;
    preview.src = mediaUrl(video.src);
    if (mediaUrl(video.poster)) preview.poster = mediaUrl(video.poster);
    const icon = document.createElement('span');
    icon.textContent = '▶';
    play.append(preview, icon);
    play.onclick = function () {
      const player = document.createElement('video');
      player.controls = player.playsInline = true;
      player.src = mediaUrl(video.src);
      open(player, play.getAttribute('aria-label'), '');
      player.play().catch(() => {});
    };
    card.append(play);
  };
})();
