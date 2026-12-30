// The browser tests: the game's page in Chromium, drawing with WebGL, on a phone-sized and a desktop-sized screen.
// GitHub's runners have 2 cores and draw WebGL in software, so each test runs more slowly there than on a developer's
// machine (the carrier's deck took 5.2 minutes there against 2.1 here): there every test gets three times its time.
// fullyParallel lets --shard split a file test by test, so CI spreads the long /play file over several jobs.
const SLOW=process.env.CI?3:1;
module.exports={SLOW,fullyParallel:true,testMatch:['test_play_browser.cjs','test_keys_forge_browser.cjs','test_keys_conversation_browser.cjs','test_battle_browser.cjs','test_pages_browser.cjs'],
 timeout:15000*SLOW,use:{headless:true,hasTouch:true,contextOptions:{reducedMotion:'reduce'},screenshot:'only-on-failure'},
 projects:[{name:'mobile',use:{viewport:{width:390,height:844}}},{name:'desktop',use:{viewport:{width:1280,height:900}}}],reporter:'list'};
