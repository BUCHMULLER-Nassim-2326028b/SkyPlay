import java.nio.file.Files;
import java.nio.file.Path;
import org.mozilla.javascript.*;

/** Execute the packaged extension in the actual Android interpreter dependency. */
public final class MetadataRuntimeCheck {
  public static void main(String[] args) throws Exception {
    String source = Files.readString(Path.of(args[0]));
    ContextFactory factory = new ContextFactory();
    factory.call(context -> {
      context.setOptimizationLevel(-1);
      context.setLanguageVersion(Context.VERSION_ES6);
      context.setClassShutter(name -> false);
      Scriptable scope = context.initSafeStandardObjects();
      context.evaluateString(scope,
        "var skyplay={settings:{get:function(key){return key==='language'?'en-US':'w342';}},http:{get:function(url){if(url.indexOf('language=en-US')<0)throw Error('Settings not applied');" +
        "if(url.indexOf('/search/')>=0)return JSON.stringify({results:[{id:42,media_type:'tv',name:'Frieren',first_air_date:'2023-01-01'}]});" +
        "if(url.indexOf('/genre/')>=0)return JSON.stringify({genres:[{id:16,name:'Animation'}]});" +
        "return JSON.stringify({id:42,name:'Frieren',first_air_date:'2023-01-01',genres:[{id:16,name:'Animation'}],poster_path:'/poster.jpg'});}}};",
        "host-fixture", 1, null);
      context.evaluateString(scope, source, "tmdb-installed", 1, null);
      Object result = context.evaluateString(scope,
        "var match=addon.metadata({id:'frieren',title:'Frieren',type:'series',year:2023});" +
        "if(!match||match.id!=='42'||match.provider!=='org.skyplay.tmdb'||match.genres[0]!=='Animation'||match.posterUrl.indexOf('/w342/')<0)throw Error('Match failed');" +
        "if(addon.metadataGenres().join(',')!=='Animation')throw Error('Genres failed');'OK';", "check", 1, null);
      System.out.println(Context.toString(result));
      return null;
    });
  }
}
