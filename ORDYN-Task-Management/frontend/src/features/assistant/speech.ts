export type SpeechResultEvent={results:ArrayLike<ArrayLike<{transcript:string}>>};
export type SpeechErrorEvent={error:string};
export type SpeechRecognizer={lang:string;interimResults:boolean;onresult:((event:SpeechResultEvent)=>void)|null;onerror:((event:SpeechErrorEvent)=>void)|null;onend:(()=>void)|null;start:()=>void;stop:()=>void};
type SpeechWindow=Window&{SpeechRecognition?:new()=>SpeechRecognizer;webkitSpeechRecognition?:new()=>SpeechRecognizer};
export function speechConstructor(value:Window){const browser=value as SpeechWindow;return browser.SpeechRecognition??browser.webkitSpeechRecognition??null}
