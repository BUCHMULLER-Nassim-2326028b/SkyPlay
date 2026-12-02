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
        Object episodes = context.evaluateString(scope, "JSON.stringify(addon.episodes({mediaId:'frieren'}))", "episodes", 1, null);
        if (!Context.toString(page).contains("zombie-sagashitemasu") || !Context.toString(episodes).contains("1:28")) throw new AssertionError("Invalid Anime-Sama result");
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
