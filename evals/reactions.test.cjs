const { reactionFor } = require("../frontend/asha-live.js");
const m=(s)=>({name:"match_cv_to_job",result:{match_score:s}}), iv=(o)=>({name:"score_interview_answer",result:{overall:o}}), err={name:"match_cv_to_job",result:{error:"Unknown job id"}};
const T=[
["lagta h mujhse nahi hoga","sad"],["मुझसे नहीं होगा","sad"],["main thak gaya hoon yaar","sad"],["feeling demotivated","sad"],["himmat toot gayi","sad"],["mera confidence kam hai","caring"],["mujhse nahi hoga ye CV banana, aap bana do","sad"],["thakur company ki job",null],
["thank you so much","shy"],["shukriya Asha","shy"],["धन्यवाद","shy"],["no thanks",null],["thanks for nothing","concerned"],
["I'm really nervous about tomorrow","caring"],["I am not nervous","glad"],["I'm not at all nervous","glad"],["not just nervous, terrified","caring"],["no tension, let's go","glad"],
["mujhe dar lag raha hai","caring"],["nahi dar raha main","glad"],["dar nahi lag raha","glad"],["nahi, nervous hoon","caring"],["nahi main nervous hoon","caring"],["interview se ghabrahat ho rahi hai","caring"],
["मुझे डर लग रहा है","caring"],["मुझे डर नहीं लग रहा","glad"],["मैं परेशान हूँ","caring"],
["I got rejected again","sad"],["company ne nikaal diya","sad"],["mujhe nikal diya","sad"],["मुझे नौकरी से निकाल दिया","sad"],["naukri nahi mil rahi","sad"],["नौकरी नहीं मिल रही","sad"],["I was laid off last week","sad"],["I didn't get the job","sad"],["I was not selected","sad"],["selection nahi hua","sad"],
["I was not rejected!","glad"],["what if they reject me?","caring"],["haven't heard back from anyone","sad"],["dar lag raha hai kyunki naukri nahi mil rahi","sad"],
["got rejected haha","sad"],["lol I am so nervous","caring"],["thank you, but I was rejected","sad"],["rejected \u{1F602}","sad"],
["I got the job!","cheer"],["naukri mil gayi!","cheer"],["interview cleared, offer mil gaya","cheer"],["मुझे नौकरी मिल गई","cheer"],["I got the job but I'm nervous","caring"],["I haven't got an offer","sad"],
["tell me a joke","laugh"],["haha that was funny","laugh"],["ek chutkula sunao","laugh"],["this is not funny","concerned"],["mazak nahi kar raha",null],["you are wrong","concerned"],
["namaste","glad"],["Find python jobs in Pune",null],["Review my CV",null],["I did load and stress testing with python",null],["Apply to JOB-101",null],["job offer letter format",null],
["I have a job description, check it",null],["history of my work",null],["Show hindi jobs",null],["I failed my last interview","sad"],["interview kharab gaya","sad"],["interview went well","cheer"],
["Match JOB-101","starry",[m(90)]],["Match JOB-105","encourage",[m(34)]],["Match",'glad',[m(60)]],["I got rejected, match me again","encourage",[m(90)]],["I got rejected, match me again","sad",[m(30)]],["haha check this","encourage",[m(30)]],["thanks, check this","starry",[m(90)]],
["compare both","encourage",[m(90),m(30)]],["match JOB-999","concerned",[err]],["I'm scared, match JOB-999","caring",[err]],
["I was worried about the deadline so I led the team","proud",[iv(4.3)]],["idk","support",[iv(1.8)]],["jobs","support",[{name:"search_jobs",result:{jobs:[]}}]],
["salary","concerned",[],{grounded:false}],["hi","concerned",[],{error:true}],["","cheer",[],{approved:true}],["haha lol",'concerned',[],{error:true}],
["When the release failed the test I was nervous but I stayed and fixed the bug",null,[],{interview:true}],["main nervous hoon","caring",[],{interview:true}],["",null],
["Got any job offers for me?",null],["have you got a job for me",null],["I have a job interview tomorrow",null],["I have an offer from a startup","cheer"],["low stress jobs please",null],["how do I explain why I was fired?","caring"],["job mil gayi thi par nikaal diya","sad"],["tension mat lo","glad"],["mera selection ho gaya","cheer"],["mera selection nahi ho raha","sad"],["main interview me fail ho gaya","sad"],["I have a dard in hand",null],["I'm sad, tell me a joke","sad"],["never been so nervous","caring"],["i dont feel nervous","glad"],["I can't find a job","sad"],
];
let bad=0; for(const [t,want,r=[],meta={}] of T){const g=reactionFor({userText:t,toolResults:r,replyMeta:meta});if((g?.face??null)!==want){bad++;console.log("FAIL",JSON.stringify(t),"want",want,"got",g?.face);}}
const FUN=new Set(["laugh","wink","proud","starry","cheer","tongue"]); // no fun face for any bad news + any result
for(const t of T.filter(x=>["sad","caring"].includes(x[1])&&!x[2]?.length).map(x=>x[0])) for(const r of [[],[m(95)],[iv(1)],[m(10)],[err]]) for(const meta of [{}, {grounded:false},{error:true}]){const g=reactionFor({userText:t,toolResults:r,replyMeta:meta}); if(FUN.has(g?.face)&&r[0]?.name!=="score_interview_answer"){bad++;console.log("UNKIND",t,g.face)}}
console.log(T.length,"cases,",bad,"failed");
