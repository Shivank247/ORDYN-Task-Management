import nodemailer from "nodemailer";
export function smtpConfigured(){const {SMTP_HOST,SMTP_PORT,SMTP_USER,SMTP_PASSWORD,EMAIL_FROM}=process.env;const port=Number(SMTP_PORT);return Boolean(SMTP_HOST&&SMTP_PORT&&SMTP_USER&&SMTP_PASSWORD&&EMAIL_FROM&&Number.isInteger(port)&&port>=1&&port<=65535)}

/** Returns false when SMTP is unavailable or delivery fails. Never logs message content. */
async function sendEmail(email:string,subject:string,text:string):Promise<boolean> {
 const {SMTP_HOST,SMTP_PORT,SMTP_USER,SMTP_PASSWORD,EMAIL_FROM}=process.env;
 if(!SMTP_HOST||!SMTP_PORT||!SMTP_USER||!SMTP_PASSWORD||!EMAIL_FROM)return false;
 const port=Number(SMTP_PORT);if(!Number.isInteger(port)||port<1||port>65535)return false;
 try{const transport=nodemailer.createTransport({host:SMTP_HOST,port,secure:port===465,auth:{user:SMTP_USER,pass:SMTP_PASSWORD},connectionTimeout:10000});await transport.sendMail({from:EMAIL_FROM,to:email,subject,text});return true}catch{return false}
}
export const sendInvitationEmail=(email:string,link:string)=>sendEmail(email,"Your ORDYN workspace invitation",`You have been invited to an ORDYN workspace. Open this link to accept: ${link}`);
export const sendVerificationEmail=(email:string,link:string)=>sendEmail(email,"Verify your ORDYN email",`Verify your email address by opening this link: ${link}`);
export const sendPasswordResetEmail=(email:string,link:string)=>sendEmail(email,"Reset your ORDYN password",`Reset your password by opening this link: ${link}`);
