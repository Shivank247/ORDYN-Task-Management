type Target={host:string;port:string;database:string};
function target(value:string):Target|null{try{const url=new URL(value);if(!["postgres:","postgresql:"].includes(url.protocol))return null;const database=decodeURIComponent(url.pathname.replace(/^\//,""));if(!database)return null;return {host:url.hostname.toLowerCase().replace(/-pooler(?=\.)/,""),port:url.port||"5432",database}}catch{return null}}
function sameDatabase(a:Target,b:Target){return a.host===b.host&&a.port===b.port&&a.database===b.database}
export function allowIsolatedDatabase(input:{optIn:string|undefined;testUrl:string|undefined;applicationUrl:string|undefined;directUrl:string|undefined}){
 if(input.optIn!=="true"||!input.testUrl||!input.applicationUrl)return false;
 const test=target(input.testUrl),application=target(input.applicationUrl),direct=input.directUrl?target(input.directUrl):null;
 if(!test||!application||(input.directUrl&&!direct)||!/(^|[_-])test($|[_-])/i.test(test.database))return false;
 return !sameDatabase(test,application)&&(!direct||!sameDatabase(test,direct));
}
