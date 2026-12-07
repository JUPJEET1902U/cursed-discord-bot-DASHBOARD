import {test} from "node:test";
import assert from "node:assert/strict";
import {prefixSchema} from "../src/lib/validation/prefix.ts";
import {serverAppearanceUpdateSchema} from "../src/lib/validation/server-appearance.ts";
import {dashboardLevelingSchema} from "../src/lib/validation/control-center.ts";

test("patched schema runtime preserves strict prefix and partial appearance semantics",()=>{
  assert.equal(prefixSchema.strict().safeParse({prefix:"?"}).success,true);
  assert.equal(prefixSchema.strict().safeParse({prefix:"?",unknown:true}).success,false);
  assert.equal(serverAppearanceUpdateSchema.safeParse({}).success,false);
  assert.deepEqual(serverAppearanceUpdateSchema.parse({bio:"CURSED"}),{bio:"CURSED"});
  assert.equal(serverAppearanceUpdateSchema.safeParse({avatar:"http://example.org/a.png"}).success,false);
});
test("cross-field leveling constraints and bounded collections remain enforced",()=>{
  const valid={enabled:true,levelUpChannelId:"123456789012345678",ignoredChannelIds:[],xpMin:5,xpMax:10,cooldownSeconds:30,announceLevelUps:true};
  assert.equal(dashboardLevelingSchema.safeParse(valid).success,true);
  assert.equal(dashboardLevelingSchema.safeParse({...valid,xpMax:1}).success,false);
  assert.equal(dashboardLevelingSchema.safeParse({...valid,levelUpChannelId:null}).success,false);
  assert.equal(dashboardLevelingSchema.safeParse({...valid,ignoredChannelIds:Array.from({length:251},()=>valid.levelUpChannelId)}).success,false);
});
