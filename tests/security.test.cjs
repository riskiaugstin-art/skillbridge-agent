/* eslint-disable @typescript-eslint/no-require-imports */
const {test} = require("node:test");
const assert = require("node:assert/strict");
const sharp = require("sharp");
const fs = require("node:fs");
const {guardWrite} = require("../src/lib/security/request.ts");
const {profileInput, cleanAvatar} = require("../src/lib/security/profile.ts");

test("Browser writes respect the application origin, content type and size", () => {
  const origin = "https://example.test";
  const request = (headers={}) => new Request(origin+"/save", {
    method:"PATCH", headers:{origin, "content-type":"application/json", "content-length":"2", ...headers}, body:"{}"
  });
  assert.equal(guardWrite(request(),"profile"),undefined);
  assert.equal(guardWrite(request({origin:"https://other.test"}),"profile").status,403);
  assert.equal(guardWrite(request({"sec-fetch-site":"cross-site"}),"logout").status,403);
  assert.equal(guardWrite(request({"content-type":"text/plain"}),"auth").status,415);
  assert.equal(guardWrite(request({"content-length":"192001"}),"profile").status,413);
  assert.equal(guardWrite(request({"content-type":"multipart/form-data; boundary=demo"}),"upload"),undefined);
});

test("Write handlers include the common request guard", () => {
  for(const path of fs.readdirSync("src/app/api",{recursive:true}).filter(x=>x.endsWith("route.ts"))){
    const source = fs.readFileSync("src/app/api/"+path,"utf8");
    assert.equal((source.match(/export async function (POST|PUT|DELETE|PATCH)\(/g)||[]).length,
      (source.match(/const blocked = guardWrite\(/g)||[]).length,path);
  }
});

test("Only supported profile fields and values are accepted", () => {
  const valid = {displayName:" Nisa ",isPublicProfile:false,bio:"Halo"};
  assert.equal(profileInput.parse(valid).displayName,"Nisa");
  for (const change of [{displayName:[]},{displayName:" "},{bio:"a".repeat(281)},{role:"USER"},{id:"demo"},{isPublicProfile:"false"}])
    assert.equal(profileInput.safeParse({...valid,...change}).success,false);
});

test("Avatar must be decoded and saved as a fresh JPEG without metadata", async () => {
  const image = (width) => sharp({create:{width,height:220,channels:3,background:"blue"}}).jpeg().withMetadata().toBuffer();
  const prefix = "data:image/jpeg;base64,";
  assert.equal(await cleanAvatar(prefix+"YWJj"),null);
  assert.equal(await cleanAvatar(prefix+(await image(221)).toString("base64")),null);
  const result = await cleanAvatar(prefix+(await image(220)).toString("base64"));
  const meta = await sharp(Buffer.from(result.slice(prefix.length),"base64")).metadata();
  assert.equal(meta.format,"jpeg");
  assert.equal(meta.width,220);
  assert.equal(meta.exif,undefined);
});
