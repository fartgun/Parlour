// Builds src/games/typetray/words.js from the wordlist-english npm package (SCOWL).
// Usage: npm pack wordlist-english, unpack it to /tmp/wl, then
//   node tools/build-typetray-words.cjs src/games/typetray/words.js
const P='/tmp/wl/package/';
const L=(n)=>[...require(P+'english-words-'+n+'.json'),...require(P+'british-words-'+n+'.json')];
const ok=w=>/^[a-z]{3,7}$/.test(w);
const BLOCK=new Set(`anal anus arse arses ass asses bastard bitch bitches bloody bollock bollocks boner boob boobs butt butts cock cocks coon crap cum cunt cunts damn dick dicks dildo dyke fag fags faggot fart farts fuck fucked fucker fucks gay gook hell homo horny jap jerk kike lesbo nazi negro nigga nigger nude nudes orgy penis pervert piss pissed poof poop porn prick pube pubes queer rape raped raper rapes rapist retard scrotum semen sex sexy shit shits slut sluts smut spic suck sucks tit tits titty turd twat urine vagina wank wanker whore whores wop booze drug drugs kill killed killer kills murder suicide`.split(/\s+/));
const blocked=(w)=>BLOCK.has(w)||BLOCK.has(w.replace(/s$/,''))||BLOCK.has(w.replace(/es$/,''))||BLOCK.has(w.replace(/(ed|ing|er|ers|y)$/,''));
const clean=(arr)=>arr.filter(ok).filter(w=>!blocked(w));
const ODD=new Set('hes huh ugh sic thy nay bob bobs ken don dons con cons amp cam mod mods pro pros ups wee sod sods nil gig hmm ohs ahs ins its ill dis buss baud duff'.split(' '));
const every=new Set(clean([...L(10),...L(20)]).filter(w=>!ODD.has(w)));
const all=new Set(clean([...L(10),...L(20),...L(35),...L(40),...L(50)]));
const bonus=[...all].filter(w=>!every.has(w)).sort();
const ev=[...every].sort();
const cnt=(w)=>{const c=new Array(26).fill(0);for(const ch of w)c[ch.charCodeAt(0)-97]++;return c};
const fits=(w,sc)=>{const c=cnt(w);return c.every((v,i)=>v<=sc[i])};
const RULE={5:[3,6],6:[3,8],7:[4,8]};
const seeds=ev.filter(w=>w.length>=5).filter(s=>{const [min,need]=RULE[s.length];const sc=cnt(s);return ev.filter(w=>w.length>=min&&fits(w,sc)).length>=need;});
const out=`// Word lists for Type Tray, built from SCOWL (Kevin Atkinson's Spell
// Checker Oriented Word Lists, via the wordlist-english npm package; its
// copyright notice is in LICENSE-wordlist.txt). English and British
// spellings, 3 to 7 letters, lower case, with rude words taken out.
// EVERYDAY: the words a tray asks you to find. BONUS: rarer real words,
// accepted for bonus points. SEEDS: everyday 5 to 7 letter words that make
// a tray with enough words in it.
export const EVERYDAY = '${ev.join(' ')}';
export const BONUS = '${bonus.join(' ')}';
export const SEEDS = '${seeds.join(' ')}';
`;
require('fs').writeFileSync(process.argv[2], out);
console.log(ev.length, bonus.length, seeds.length, [5,6,7].map(n=>seeds.filter(w=>w.length==n).length), out.length);
