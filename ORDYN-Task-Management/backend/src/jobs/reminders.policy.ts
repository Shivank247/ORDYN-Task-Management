export function reminderType(dueAt:Date|null,now:Date):"TASK_DUE"|"TASK_OVERDUE" {return dueAt!==null&&dueAt<now?"TASK_OVERDUE":"TASK_DUE"}
export function shouldNotify(member:boolean,enabled:boolean,status:string):boolean {return member&&enabled&&status!=="COMPLETED"&&status!=="ARCHIVED"}
