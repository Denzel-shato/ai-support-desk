// Fictional data only. No Firebase, Gmail, Gemini or n8n connection.
import { statsFromTickets } from "../../src/lib/overview.ts";

export const now = new Date("2026-12-03T14:30:00Z");
const ago = (minutes) => new Date(+now - minutes * 60000).toISOString();
const reset = "Check your spam or junk folder for the reset message.";
const wait = "Wait five minutes before requesting another reset email.";
const make = (id, name, summary, minutes, fields = {}) => ({
  id: "demo-" + id, customerName: name,
  customerEmail: name.toLowerCase().replace(/ /g, ".") + "@example.com",
  summary, message: summary, createdAt: ago(minutes), priority: "Low",
  category: "Question", sentiment: "Neutral", status: "open",
  kbStatus: "covered", escalationRequired: false, escalationStatus: "not_required",
  reviewStatus: "awaiting_review", ...fields,
});
const escalated = (minutes, reason) => ({
  escalationRequired: true, escalationStatus: "required",
  escalatedAt: ago(minutes), escalationReason: reason,
  reviewStatus: "awaiting_review",
});
export const tickets = [
  make("sam", "Sam Rivera", "CSV export stuck on Preparing", 12, {
    message: "My CSV export is stuck on Preparing. I have tried twice and still cannot download the report.",
    priority: "Medium", category: "Bug", sentiment: "Frustrated",
    reason: "The customer reports a repeated export failure.",
    kbStatus: "covered", relevantSection: "Export troubleshooting",
    coverageReason: "The proposed cache-clearing step is absent from the cited article.",
    supportedSteps: ["Clear your browser cache and start the export again."],
    unsupportedParts: [], ...escalated(12, "Automatic guidance blocked: proposed step is not in the cited article (step_not_in_article)."),
    aiResponse: "Hi Sam, thanks for letting us know. Clear your browser cache and start the export again.",
    responseStatus: "draft",
  }),
  make("jordan", "Jordan Lee", "Team unable to sign in", 25, {
    message: "Nobody on our team can sign in since this morning.",
    priority: "Urgent", category: "Bug", sentiment: "Frustrated",
    reason: "A team-wide access issue blocks work.", kbStatus: "not_covered",
    coverageReason: "The knowledge base does not cover a team-wide outage.",
    unsupportedParts: ["Team-wide access failure"], ...escalated(25, "High-priority ticket requires faster attention"),
    aiResponse: "Hi Jordan, we need to investigate this with our technical team.",
  }),
  make("avery", "Avery Morgan", "Password reset email has not arrived", 48, {
    message: "The password reset email never arrived.", relevantSection: "Password reset email has not arrived",
    reason: "A routine password reset question.", coverageReason: "Both troubleshooting steps are covered.",
    supportedSteps: [reset, wait], customerResponse: reset + "\n" + wait,
  }),
  make("unknown", "Casey Park", "Payment confirmation not received", 80, {
    priority: "High", category: "Billing", sentiment: "Concerned", kbStatus: "not_covered",
    ...escalated(80, "Payment verification needs staff review."),
    reviewStatus: "approved", responseStatus: "unknown",
    responseQueuedAt: ago(35), responseError: "Delivery could not be confirmed. Check the mailbox before sending again.",
    finalResponse: "Hi Casey, we are checking the payment record and will update you once we have confirmed the transaction.",
    aiResponse: "We need to check the payment record.",
  }),
  make("taylor", "Taylor Ellis", "Profile changes not saving", 125, {
    priority: "High", category: "Bug", kbStatus: "not_covered", ...escalated(125, "Account changes require staff investigation."),
    aiResponse: "Thanks for reporting this. Our team will check your account settings.",
  }),
  make("riley", "Riley Chen", "How to update a profile photo", 180, {status:"resolved", resolvedAt:ago(95), resolvedBy:"Demo operator"}),
  make("morgan", "Morgan Bell", "Verification email delayed", 240, {priority:"Medium"}),
  make("quinn", "Quinn Hayes", "App crashes when opening settings", 360, {priority:"High", category:"Bug", kbStatus:"not_covered", ...escalated(360,"The reported crash requires investigation.")}),
];
const names = ["Alex Reed","Jamie Brooks","Robin Wells","Drew Stone","Sky Monroe","Emery Blake","Reese Lane","Cameron Gray"];
const subjects = ["Update account details","Reset password","Dashboard loading slowly","Change notification settings","Access a saved report","Find invoice history","Update profile information","Account verification question"];
for (let i=0;i<28;i++) {
  const minutes = 1440*(1+Math.floor(i/5))+90+(i%5)*105;
  const priority = ["Low","Medium","Low","High","Medium"][i%5];
  const high = priority==="High";
  const resolved = i%3!==0;
  tickets.push(make("history-"+i, names[i%names.length], subjects[i%subjects.length], minutes, {
    priority, kbStatus:high?"not_covered":"covered",
    ...(high?escalated(minutes,"Requires manual investigation."):{}),
    ...(resolved?{status:"resolved",resolvedAt:ago(minutes-40),resolvedBy:"Demo operator"}:{}),
  }));
}
export const articles = [
  {id:"password-reset",title:"Password reset email has not arrived",category:"Account access",active:true,keywords:["password","reset","email"],content:"## Before you request another email\n\n"+reset+"\n\n"+wait+"\n\n## If the email still does not arrive\n\nCheck that you entered the email address associated with your account.",updatedAt:ago(1440),version:"demo-v1"},
  {id:"export",title:"Export troubleshooting",category:"Reports",active:true,keywords:["csv","export"],content:"## Restart an export\n\nRefresh the reports page and start the export again.",updatedAt:ago(2880),version:"demo-v1"},
  {id:"verification",title:"Account verification email",category:"Account access",active:true,keywords:["verification","email"],content:"Check your spam or junk folder for the verification message.",updatedAt:ago(4320),version:"demo-v1"},
  {id:"profile",title:"Update a profile photo",category:"Profile",active:true,keywords:["photo","profile"],content:"Open your profile settings and select a new profile photo.",updatedAt:ago(5760),version:"demo-v1"},
];
export function apiFixture(url) {
  const p=url.pathname;
  if(p==="/api/auth/session") return {user:{username:"Demo operator"}};
  if(p==="/api/settings") return {settings:{timeZone:"UTC",autoRefreshMinutes:0,defaultSort:"newest"}};
  if(p==="/api/overview") return {stats:statsFromTickets(tickets,now),recent:tickets.slice(0,8),scanned:tickets.length,partial:false,computedAt:now.toISOString(),timeZone:"UTC"};
  if(p==="/api/knowledge-base") return articles;
  if(p==="/api/tickets") {
    const rows=url.searchParams.get("view")==="escalations"?tickets.filter(t=>t.escalationStatus==="required"):tickets;
    return {tickets:rows,nextCursor:null,hasMore:false,scanLimited:false,total:rows.length,unlisted:0};
  }
  const m=p.match(/^\/api\/tickets\/([^/]+)(\/messages)?$/);
  if(m) {
    const ticket=tickets.find(t=>t.id===decodeURIComponent(m[1]));
    if(ticket) return m[2]?{messages:[]}:ticket;
  }
  throw new Error("Unexpected fixture route: "+p);
}
