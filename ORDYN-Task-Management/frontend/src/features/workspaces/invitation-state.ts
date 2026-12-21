export function invitationFingerprint(workspace:string,email:string,role:string){return JSON.stringify([workspace,email.trim().toLowerCase(),role])}
export function invitationDelivery(result:{delivery:string;manualInvitationLink?:string;message?:string}){
 if(result.delivery==="manual"&&result.manualInvitationLink)return {message:"Email delivery unavailable. Share this private link with the intended recipient.",link:result.manualInvitationLink};
 if(result.delivery==="email")return {message:"Invitation sent by email.",link:""};
 return {message:result.message??"The original invitation link cannot be recovered on replay.",link:""};
}
