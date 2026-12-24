// A made-up galaxy for the tests (not a test itself, and no part of the game): 36 stars in two sectors, laid out by
// static/keys/world.js from the seed, the same each time. The layout tests pin exact seeds whose stars and worlds sit
// awkwardly close, so the stars keep the ids ("practice-7") they had when the game could build these itself: an id
// decides its star's world, and new ids would move the cases the tests guard.
const World=require('./static/keys/world.js');
function madeUp(seed,options){
 const rand=World.random(seed),first=["Ast","Bri","Cal","Dor","Eld","Fen","Gal","Hel","Ior","Jun","Kel","Lum","Mir","Nor","Ory","Pel"],
  last=["ara","eth","ion","ova","ume","ys","ant","ix"];
 const sectors=[{id:"practice-a",name:"Made-up sector A",supported:false},{id:"practice-b",name:"Made-up sector B",supported:false}];
 const coins=Array.from({length:36},(_,i)=>({id:"practice-"+i,name:first[i%first.length]+last[Math.floor(rand()*last.length)],symbol:"",
  rank:i+1,market_cap:1e12/Math.pow(i+1,1.6),change_24h:(rand()-.5)*(i%7===0?50:12),labels:[],home:i===0?null:sectors[i%2].id}));
 return World.build({coins,constellations:sectors,fetched_at:null},seed,options);
}
module.exports={madeUp};
