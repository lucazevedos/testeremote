document.addEventListener('DOMContentLoaded', function () {
  var videos = document.querySelectorAll('video[data-lazy]');
  if (!videos.length) return;

  if (!('IntersectionObserver' in window)) {
    videos.forEach(loadVideo);
    return;
  }

  var observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        loadVideo(entry.target);
        observer.unobserve(entry.target);
      }
    });
  }, { rootMargin: '200px 0px' });

  videos.forEach(function (video) { observer.observe(video); });

  function loadVideo(video) {
    var sources = video.querySelectorAll('source[data-src]');
    sources.forEach(function (source) {
      source.src = source.dataset.src;
    });
    video.load();
  }
});
