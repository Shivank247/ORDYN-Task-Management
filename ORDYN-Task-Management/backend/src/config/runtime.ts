/** Fail closed on missing or unsafe production configuration without printing secrets. */
export function validateProductionConfig(env:NodeJS.ProcessEnv){
 if(env.NODE_ENV!=="production")return;
 if(!env.JWT_ACCESS_SECRET||env.JWT_ACCESS_SECRET.length<32)throw new Error("Production JWT_ACCESS_SECRET must contain at least 32 characters.");
 for(const name of ["DATABASE_URL","DIRECT_URL"] as const){const value=env[name];try{if(!value||!["postgres:","postgresql:"].includes(new URL(value).protocol))throw new Error()}catch{throw new Error(`Production ${name} must be configured as a PostgreSQL URL.`)}}
 try{if(!env.CLIENT_ORIGIN)throw new Error();const origin=new URL(env.CLIENT_ORIGIN);if(origin.protocol!=="https:"||origin.origin!==env.CLIENT_ORIGIN||origin.username||origin.password)throw new Error()}catch{throw new Error("Production CLIENT_ORIGIN must be an exact HTTPS origin.")}
}
