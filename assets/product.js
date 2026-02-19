document.addEventListener("DOMContentLoaded", function () {
  var main = new Splide("#main-slider", {
    type: "fade",
    heightRatio: 1,
    pagination: false,
    arrows: false,
    cover: true,
  });

  const thumbnailSlider = document.querySelector("#thumbnail-slider");
  if (thumbnailSlider) {
    var thumbnails = new Splide("#thumbnail-slider", {
      rewind: true,
      fixedWidth: 104,
      isNavigation: true,
      gap: 10,
      focus: "center",
      pagination: false,
      cover: true,
      dragMinThreshold: {
        mouse: 4,
        touch: 10,
      },
      breakpoints: {
        640: {
          fixedWidth: 66,
          fixedHeight: 38,
        },
      },
    });

    main.sync(thumbnails);
    main.mount();
    thumbnails.mount();
  } else {
    main.mount();
  }
});
