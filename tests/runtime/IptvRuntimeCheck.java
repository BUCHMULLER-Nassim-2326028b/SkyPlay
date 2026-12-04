import java.nio.file.*;
import java.net.URI;
import org.mozilla.javascript.*;

/** Execute the packaged extension with the same Rhino language level as Android. */
public final class IptvRuntimeCheck {
  public static void main(String[] args) throws Exception {
    Context cx = Context.enter();
    try {
      cx.setOptimizationLevel(-1); cx.setLanguageVersion(Context.VERSION_ES6); cx.setClassShutter(name -> false);
      Scriptable scope = cx.initSafeStandardObjects();
      ScriptableObject.putProperty(scope, "read", new BaseFunction() {
        @Override public Object call(Context context, Scriptable parent, Scriptable self, Object[] input) {
          String url = Context.toString(input[0]);
          String name = url.endsWith("countries.json") ? "countries.json" : url.endsWith("guide.xml") ? "guide.xml" : "fr.m3u";
          try {return Files.readString(Path.of(args[1], name));} catch (Exception error) {throw new RuntimeException(error);}
        }
      });
      ScriptableObject.putProperty(scope, "url", new BaseFunction() {
        @Override public Object call(Context context, Scriptable parent, Scriptable self, Object[] input) {
          URI uri = URI.create(Context.toString(input[0])); Scriptable result = context.newObject(parent);
          String user = uri.getRawUserInfo();
          ScriptableObject.putProperty(result, "href", uri.toString()); ScriptableObject.putProperty(result, "hostname", uri.getHost());
          ScriptableObject.putProperty(result, "username", user == null ? "" : user); ScriptableObject.putProperty(result, "password", "");
          ScriptableObject.putProperty(result, "port", uri.getPort() < 0 ? "" : Integer.toString(uri.getPort()));
          return result;
        }
      });
      cx.evaluateString(scope, "var skyplay={http:{get:read},url:url};", "host", 1, null);
      cx.evaluateString(scope, Files.readString(Path.of(args[0])), "iptv-addon", 1, null);
      Object result = cx.evaluateString(scope, "(function(){var countries=addon.tvCountries();if(!countries.length)throw Error('countries');var page=addon.tvChannels({country:'FR'});if(page.items.length!==40||!page.groups.length)throw Error('channels');var guide=addon.tvGuide({ids:page.items.slice(0,8).map(function(c){return c.id;})});if(guide.unavailable)throw Error('guide');return JSON.stringify({countries:countries.length,channels:page.total,page:page.items.length,groups:page.groups.length,programmes:guide.channels.reduce(function(n,c){return n+c.programs.length;},0)});})()", "check", 1, null);
      System.out.println(Context.toString(result));
    } finally {Context.exit();}
  }
}
