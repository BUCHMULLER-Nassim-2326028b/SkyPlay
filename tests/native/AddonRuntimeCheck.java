import java.nio.file.Files;
import java.nio.file.Path;
import org.mozilla.javascript.*;

/** Standalone smoke check against the actual interpreter dependency, no Android mocks. */
public final class AddonRuntimeCheck {
  public static void main(String[] args) throws Exception {
    String source = Files.readString(Path.of(args[0]));
    long[] deadline = {System.nanoTime() + 2_000_000_000L};
    ContextFactory factory = new ContextFactory() {
      protected Context makeContext() {
        Context context = super.makeContext();
        context.setOptimizationLevel(-1);
        context.setLanguageVersion(Context.VERSION_ES6);
        context.setInstructionObserverThreshold(10000);
        return context;
      }
      protected void observeInstructionCount(Context context, int count) {
        if (System.nanoTime() > deadline[0]) throw new EvaluatorException("Timeout");
      }
    };
    factory.call(context -> {
      context.setClassShutter(name -> false);
      Scriptable scope = context.initSafeStandardObjects();
      if (args.length > 1) {
        ScriptableObject.putProperty(scope, "hostGet", new BaseFunction() {
          public Object call(Context cx, Scriptable parent, Scriptable receiver, Object[] arguments) {
            String url = Context.toString(arguments[0]);
            try {
              if (args.length > 3 && url.contains("/saison1/vf/")) return Files.readString(Path.of(args[3], "vf.html"));
              if (args.length > 3 && url.contains("/saison2/")) return Files.readString(Path.of(args[3], "saison2.html"));
              if (args.length > 3 && url.contains("/api/lien.php")) {
                String vf = Files.readString(Path.of(args[3], "vf.html"));
                java.util.regex.Matcher first = java.util.regex.Pattern.compile("var\\s+eps1\\s*=\\s*\\[\"lien:(\\d+)").matcher(vf);
                boolean french = first.find() && url.contains("l=" + first.group(1));
                return Files.readString(Path.of(args[3], french ? "vf-player.json" : "player.json"));
              }
              if (args.length > 3 && java.net.URI.create(url).getHost().equals("ansembed.net")) return Files.readString(Path.of(args[3], Files.readString(Path.of(args[3], "vf-player.json")).contains(url) ? "vf-player.html" : "player.html"));
              if (args.length > 2 && url.equals("https://anime-sama.to/catalogue/")) return Files.readString(Path.of(args[2], "source-filters.txt"));
              if (url.contains("fragment.php")) return Files.readString(Path.of(args[1], "catalogue.json"));
              if (url.contains("/saison1/")) return Files.readString(Path.of(args[1], "season.txt"));
              return Files.readString(Path.of(args[1], "details.txt"));
            } catch (Exception error) { throw new RuntimeException(error); }
          }
        });
        ScriptableObject.putProperty(scope, "hostUrl", new BaseFunction() {
          public Object call(Context cx, Scriptable parent, Scriptable receiver, Object[] arguments) {
            java.net.URI uri = java.net.URI.create(Context.toString(arguments[0]));
            if (arguments.length > 1 && arguments[1] != Undefined.instance) uri = java.net.URI.create(Context.toString(arguments[1])).resolve(uri);
            Scriptable object = cx.newObject(parent);
            ScriptableObject.putProperty(object, "href", uri.toString());
            ScriptableObject.putProperty(object, "protocol", uri.getScheme() + ":");
            ScriptableObject.putProperty(object, "hostname", uri.getHost());
            ScriptableObject.putProperty(object, "pathname", uri.getPath());
            ScriptableObject.putProperty(object, "username", "");
            ScriptableObject.putProperty(object, "password", "");
            return object;
          }
        });
        context.evaluateString(scope, "var skyplay={http:{get:function(url){return String(hostGet(url));}},url:function(value,base){return hostUrl(value,base);}};", "sdk", 1, null);
      }
      context.evaluateString(scope, source, "example", 1, null);
      Object page = context.evaluateString(scope, "JSON.stringify(addon.catalog({}))", "catalog", 1, null);
      if (args.length > 1) {
        if (source.contains("catalogBuild:function(args)")) {
          Object generated = context.evaluateString(scope, "JSON.stringify(addon.catalogBuild({}))", "catalog-build", 1, null);
          if (!Context.toString(generated).contains("zombie-sagashitemasu")) throw new AssertionError("Invalid generated catalogue page");
          if (!Context.toBoolean(context.evaluateString(scope, "Object.keys(addon.catalogBuild({})).sort().join(',') === 'items,nextCursor'", "snapshot-contract", 1, null))) throw new AssertionError("Unexpected snapshot fields");
        }
        if (args.length > 2) {
          Object filters = context.evaluateString(scope, "JSON.stringify(addon.filters({}))", "filters", 1, null);
          if (!Context.toString(filters).contains("Action")) throw new AssertionError("Invalid filters");
          context.evaluateString(scope, "JSON.stringify(addon.catalog({query:{sort:'ajout',mediaType:'series',genres:['Action'],yearMin:2020}}))", "catalog-query", 1, null);
        }
        if (args.length > 3) {
          Object version = context.evaluateString(scope, "JSON.stringify(addon.episodes({mediaId:'frieren',selection:{seasonId:'saison1',version:'vf'}}))", "vf-episodes", 1, null);
          if (!Context.toString(version).contains("saison1/vf#1") || !Context.toString(version).contains("selectedVersion\":\"vf")) throw new AssertionError("Invalid VF selection");
          Object french = context.evaluateString(scope, "JSON.stringify(addon.sources({mediaId:'frieren',episodeId:'saison1/vf#1'}))", "vf-source", 1, null);
          if (!Context.toString(french).contains(".m3u8") || !Context.toString(french).contains("language\":\"fr")) throw new AssertionError("Invalid VF source");
          Object streams = context.evaluateString(scope, "JSON.stringify(addon.sources({mediaId:'frieren',episodeId:'saison1/vostfr#1'}))", "source", 1, null);
          if (!Context.toString(streams).contains(".m3u8") || !Context.toString(streams).contains("ansembed.net")) throw new AssertionError("Invalid observed source");
        }
        Object episodes = context.evaluateString(scope, "JSON.stringify(addon.episodes({mediaId:'frieren'}))", "episodes", 1, null);
        if (!Context.toString(page).contains("zombie-sagashitemasu") || !Context.toString(episodes).contains("saison1/vostfr#28")) throw new AssertionError("Invalid Anime-Sama result");
      } else {
        Object streams = context.evaluateString(scope, "JSON.stringify(addon.sources({mediaId:'sample-video'}))", "sources", 1, null);
        if (!Context.toString(page).contains("sample-video") || !Context.toString(streams).contains("https://")) throw new AssertionError("Invalid example result");
      }
      if (!Context.toBoolean(context.evaluateString(scope, "typeof Packages === 'undefined' && typeof java === 'undefined'", "java-access", 1, null))) throw new AssertionError("Java bridge exposed");
      return null;
    });
    deadline[0] = System.nanoTime() + 10_000_000L;
    boolean stopped = false;
    try { factory.call(context -> context.evaluateString(context.initSafeStandardObjects(), "while(true){}", "budget", 1, null)); }
    catch (EvaluatorException expected) { stopped = true; }
    if (!stopped) throw new AssertionError("Loop not interrupted");
    System.out.println("Rhino example, Java access restrictions and instruction deadline passed.");
  }
}
