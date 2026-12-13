(function () {
  "use strict";

  // Render before main.js initializes the carousel and scroll effects.
  var content = window.workbooksContent;
  if (!content) return;

  function element(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  var categories = document.querySelector(".wb-categories");
  var track = document.querySelector(".wb-carousel-track");
  var dots = document.querySelector(".wb-dots");
  var index = 0;

  content.categories.forEach(function (category) {
    var section = element("section", "wb-category");
    var heading = element("h3", "wb-category-title", category.title);
    heading.id = "wb-category-" + category.id;
    section.setAttribute("aria-labelledby", heading.id);
    section.appendChild(heading);
    var list = element("ul", "wb-list");

    category.items.forEach(function (workbook) {
      var active = index === 0 ? " is-active" : "";
      var item = element("li", "wb-item" + active);
      item.dataset.index = index;
      item.dataset.desc = workbook.description;
      var link = element("a");
      link.setAttribute("href", workbook.href);
      link.appendChild(element("span", "tag", workbook.tag));
      link.appendChild(element("h3", "", workbook.title));
      item.appendChild(link);
      list.appendChild(item);

      var slide = element("figure", "wb-slide" +
        (workbook.imageFit === "contain" ? " wb-slide-contain" : "") + active);
      slide.dataset.index = index;
      var image = element("img");
      image.setAttribute("src", workbook.image);
      image.alt = workbook.imageAlt;
      slide.appendChild(image);
      track.appendChild(slide);

      var dot = element("button", "wb-dot" + active);
      dot.type = "button";
      dot.dataset.index = index;
      dot.setAttribute("aria-label", (index + 1) + "件目を表示");
      dots.appendChild(dot);
      index++;
    });

    section.appendChild(list);
    categories.appendChild(section);
  });

  // An empty catalog should leave the rest of the page usable.
  if (!index) document.querySelector(".wb-feature").hidden = true;

  var pickups = document.querySelector(".wb-pickups");
  content.pickups.forEach(function (pickup) {
    var article = element("article", "wb-pickup");
    article.setAttribute("aria-labelledby", pickup.id);
    if (!pickup.video) {
      var poster = element("img");
      poster.src = pickup.poster;
      poster.alt = "";
      poster.loading = "lazy";
      article.appendChild(poster);
    } else {
      var video = element("video");
      video.controls = true;
      video.playsInline = true;
      video.preload = "none";
      video.setAttribute("poster", pickup.poster);
      video.setAttribute("aria-label", pickup.title + "の紹介動画");
      var source = element("source");
      source.setAttribute("src", pickup.video);
      source.type = "video/mp4";
      video.appendChild(source);
      var fallback = element("a", "", "紹介動画を開く");
      fallback.setAttribute("href", pickup.video);
      video.appendChild(fallback);
      article.appendChild(video);
    }

    var body = element("div", "wb-pickup-body");
    body.appendChild(element("span", "wb-pickup-label", "Pick Up"));
    var title = element("h3", "", pickup.title);
    title.id = pickup.id;
    body.appendChild(title);
    var description = element("p");
    pickup.description.forEach(function (line, i) {
      if (i) description.appendChild(element("br"));
      description.appendChild(document.createTextNode(line));
    });
    body.appendChild(description);
    var cta = element("a", "wb-pickup-cta", "ドリルをはじめる ");
    cta.setAttribute("href", pickup.href);
    var arrow = element("span", "", "→");
    arrow.setAttribute("aria-hidden", "true");
    cta.appendChild(arrow);
    body.appendChild(cta);
    article.appendChild(body);
    pickups.appendChild(article);
  });
  if (!content.pickups.length) pickups.hidden = true;

  // These authored HTML fragments are shared with the town's book reader.
  content.readings.concat(content.siteReadings || []).forEach(function (book) {
    book.pages.forEach(function (page) {
      var target = document.querySelector('[data-reading-page="' + page.id + '"]');
      if (target) target.innerHTML = page.html;
    });
  });
})();
