import {apiRequest} from "../../lib/http";
export type Notification={id:string;title:string;body:string|null;readAt:string|null;createdAt:string};
type Request=(path:string)=>Promise<unknown>;
export async function loadNotifications(request:Request=apiRequest){
 const [list,count]=await Promise.all([request("/notifications"),request("/notifications/unread-count")]);
 const page=list as {data:Notification[];nextCursor?:string|null};
 return {items:page.data,nextCursor:page.nextCursor??null,count:(count as {count:number}).count};
}
