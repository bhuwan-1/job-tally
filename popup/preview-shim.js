// Preview shim: fake chrome.* APIs + sample data so popup.js renders outside an extension
const now = Date.now(), H = 3600e3, D = 24*H;
const sample = [
  {id:'1', jobTitle:'Frontend Engineer', company:'Canva', site:'seek', url:'https://seek.com.au/job/1', timestamp:now-2*H, source:'auto'},
  {id:'2', jobTitle:'Software Engineer II', company:'Atlassian', site:'linkedin', url:'https://linkedin.com/jobs/view/2', timestamp:now-5*H, source:'auto'},
  {id:'3', jobTitle:'Full Stack Developer', company:'REA Group', site:'linkedin', url:'https://linkedin.com/jobs/view/3', timestamp:now-1*D, source:'auto'},
  {id:'4', jobTitle:'React Developer', company:'Telstra', site:'indeed', url:'https://indeed.com/viewjob?jk=4', timestamp:now-1.2*D, source:'auto'},
  {id:'5', jobTitle:'Junior Web Developer', company:'Deloitte Digital', site:'glassdoor', url:null, timestamp:now-2*D, source:'manual'},
  {id:'6', jobTitle:'Frontend Developer', company:'Xero', site:'seek', url:'https://seek.com.au/job/6', timestamp:now-2.5*D, source:'auto'},
  {id:'7', jobTitle:'Software Graduate', company:'WiseTech', site:'linkedin', url:'https://linkedin.com/jobs/view/7', timestamp:now-3*D, source:'auto'},
  {id:'8', jobTitle:'UI Engineer', company:'Afterpay', site:'indeed', url:null, timestamp:now-3.1*D, source:'auto'},
  {id:'9', jobTitle:'Web Developer', company:'NAB', site:'seek', url:null, timestamp:now-3.4*D, source:'auto'},
  {id:'10', jobTitle:'Frontend Engineer', company:'Qantas', site:'linkedin', url:null, timestamp:now-3.6*D, source:'auto'},
  {id:'11', jobTitle:'JS Developer', company:'SEEK', site:'seek', url:null, timestamp:now-3.8*D, source:'auto'},
  {id:'12', jobTitle:'Software Eng', company:'CBA', site:'linkedin', url:null, timestamp:now-3.9*D, source:'auto'},
];
window.chrome = {
  storage: { local: { get: async () => ({applications: sample}), set: async () => {} }, onChanged: { addListener(){} } },
  runtime: { sendMessage: async () => {} },
};
