export type Role="OWNER"|"ADMIN"|"MEMBER"|"VIEWER";
export function canManageMember(actor:Role,target:Role,isSelf:boolean){return !isSelf&&target!=="OWNER"&&(actor==="OWNER"||(actor==="ADMIN"&&target!=="ADMIN"))}
export function assignableRoles(actor:Role):Role[]{return actor==="OWNER"?["ADMIN","MEMBER","VIEWER"]:actor==="ADMIN"?["MEMBER","VIEWER"]:[]}
