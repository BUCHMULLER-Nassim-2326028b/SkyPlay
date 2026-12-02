/* SkyPlay Add-on API 1. Synchronous JS, interpreted outside React Native. */
var addon = {
  catalog: function () {
    return {items: [{id: "sample-video", title: "Vidéo de test Media3", type: "movie", genres: ["Animation"]}], nextCursor: null};
  },
  search: function (args) {
    var page = addon.catalog();
    page.items = page.items.filter(function (item) {return item.title.toLowerCase().indexOf(String(args.query || "").toLowerCase()) >= 0;});
    return page;
  },
  details: function (args) {
    if (args.mediaId !== "sample-video") throw new Error("Unknown media");
    return addon.catalog().items[0];
  },
  episodes: function () {return {items: [], nextCursor: null};},
  sources: function (args) {
    addon.details(args);
    return [{id: "mp4", label: "Media3 · MP4", url: "https://storage.googleapis.com/exoplayer-test-media-1/mp4/android-screens-10s.mp4", format: "mp4"}];
  }
};
