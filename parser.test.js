// Parser test harness — run: node parser.test.js
// Extracts the pure parser from index.html and tests it against the three real
// Cloudflare replies from 2026-12-28 plus garbage input.
const fs = require("fs");
const path = require("path");

const html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
const m = html.match(/\/\* === PARSER START[\s\S]*?=== PARSER END === \*\//);
if (!m) { console.error("FAIL: parser block not found in index.html"); process.exit(1); }
const { parseDetection, hasDuplicateCharacters } =
  new Function(m[0] + "; return { parseDetection, hasDuplicateCharacters };")();
const worker = fs.readFileSync(path.join(__dirname, "worker.js"), "utf8");
const wm = worker.match(/\/\* === DUPLICATE GUARD START[\s\S]*?=== DUPLICATE GUARD END === \*\//);
if (!wm) { console.error("FAIL: duplicate guard block not found in worker.js"); process.exit(1); }
const duplicateCharacterCount = new Function(wm[0] + "; return duplicateCharacterCount;")();

const TRIO = `**Scene Continuity Analysis**

**Characters:**

* TRI: Name: TRI | Look: Smiling | Costume: Red and blue jumpsuit | Colours: Red, blue, and orange | Height: Tallest | Props: Holding a blue triangle-shaped object | Position: Left
* SQUA: Name: SQUA | Look: Serious | Costume: Blue jacket and pants | Colours: Blue, yellow, and white | Height: Middle | Props: Holding a blue square-shaped object | Position: Centre
* CIRL: Name: CIRL | Look: Angry | Costume: Blue hoodie and pants | Colours: Blue, red, and orange | Height: Shortest | Props: None | Position: Right

**Place:**

* The scene appears to be set in a neutral background, possibly a studio or a plain environment.

**Style:**

* The style of the animation is cartoonish and stylized, with exaggerated features and bright colors.

**Lighting:**

* The lighting in the scene is soft and even, with no harsh shadows or highlights.

**Start Frame:**

* The start frame is not explicitly defined, but it appears to be the moment when the three characters are standing in their current positions.

**End Frame:**

* The end frame is not explicitly defined, but it appears to be the moment when the scene fades to black or cuts to a new scene.`;

const PANORAMA = `**Scene Continuity Analysis**

**Characters:**

1. **Character 1**: Look: Angry | Costume: Blue and red outfit | Colours: Blue, red, yellow | Height: Average | Props: None | Position: Right
2. **Character 2**: Look: Sad | Costume: Pink dress | Colours: Pink | Height: Short | Props: None | Position: Left
3. **Character 3**: Look: Angry | Costume: Green jacket | Colours: Green, brown | Height: Tall | Props: None | Position: Centre
4. **Character 4**: Look: Happy | Costume: Blue and red outfit | Colours: Blue, red, yellow | Height: Average | Props: None | Position: Right
5. **Character 5**: Look: Angry | Costume: Blue and red outfit | Colours: Blue, red, yellow | Height: Average | Props: None | Position: Centre
6. **Character 6**: Look: Sad | Costume: Pink dress | Colours: Pink | Height: Short | Props: None | Position: Left

**Place:**
A street with buildings and people walking around.

**Style:**
Cartoonish and exaggerated.

**Lighting:**
Dimly lit, with streetlights and lamps providing illumination.

**Start Frame:**
The scene starts with Character 1 on the right side of the image.

**End Frame:**
The scene ends with Character 6 on the left side of the image.`;

const STREET = `**Scene Continuity Analysis**

**Characters:**

* Character 1: Woman | Look: Curious | Costume: Casual | Colours: Yellow, Red, Blue | Height: Tall | Props: Handbag | Position: Left
* Character 2: Man | Look: Serious | Costume: Casual | Colours: Red, White, Blue | Height: Average | Props: Hat | Position: Left
* Character 3: Man | Look: Serious | Costume: Formal | Colours: Black, White | Height: Average | Props: None | Position: Centre
* Character 4: Man | Look: Serious | Costume: Casual | Colours: Grey, Black | Height: Average | Props: None | Position: Centre
* Character 5: Woman | Look: Curious | Costume: Casual | Colours: Green, Brown | Height: Average | Props: None | Position: Right
* Character 6: Boy | Look: Curious | Costume: Casual | Colours: Blue | Height: Short | Props: None | Position: Right

**Place:**

* Street with buildings and fog

**Style:**

* Cartoonish

**Lighting:**

* Foggy, dimly lit

**Start Frame:**

* Top-left corner of the image

**End Frame:**

* Bottom-right corner of the image`;

let pass = 0, fail = 0;
function check(name, cond, detail) {
  if (cond) { pass++; console.log("PASS", name); }
  else { fail++; console.log("FAIL", name, detail ? JSON.stringify(detail) : ""); }
}

const trio = parseDetection(TRIO);
check("trio parses", !!trio);
check("trio exactly 3", trio && trio.characters.length === 3, trio && trio.characters.length);
check("trio names title-cased", trio && trio.characters.map(c => c.name).join(",") === "Tri,Squa,Cirl", trio && trio.characters.map(c => c.name));
check("trio positions", trio && trio.characters.map(c => c.position).join(",") === "Left,Centre,Right");
check("trio colours", trio && /red/i.test(trio.characters[0].colours) && /blue/i.test(trio.characters[2].colours));
check("trio Cirl props None cleared", trio && trio.characters[2].props === "");
check("trio place/style/lighting", trio && /neutral background/.test(trio.place) && /cartoonish/i.test(trio.style) && /soft and even/.test(trio.lighting));

const pano = parseDetection(PANORAMA);
check("panorama parses 6", pano && pano.characters.length === 6, pano && pano.characters.length);
check("panorama names", pano && pano.characters[0].name === "Character 1" && pano.characters[5].name === "Character 6", pano && pano.characters.map(c => c.name));
check("panorama place", pano && /street/i.test(pano.place));

const street = parseDetection(STREET);
check("street parses 6", street && street.characters.length === 6, street && street.characters.length);
check("street place fog", street && /fog/.test(street.place));
check("street lighting", street && /foggy/i.test(street.lighting));

// Garbage must return null so the page preserves the existing cast.
check("garbage null", parseDetection("hello world, no structure here at all") === null);
check("empty null", parseDetection("") === null);
check("null null", parseDetection(null) === null);
check("prose null", parseDetection("The image shows three friends standing together smiling at the camera.") === null);

// Regression: clean() must not eat the leading digit of "3D cartoon style".
const style3d = parseDetection(`CHARACTERS:
- Name: TRI | Look: triangle head, spiky hair, grinning | Costume: red jumpsuit | Colours: red | Height: Tallest | Props: None | Position: Left
PLACE: village
STYLE: 3D cartoon style
LIGHTING: daylight
START FRAME: Tri stands
END FRAME: Tri walks`);
check("3D style preserved", style3d && style3d.style === "3D cartoon style", style3d && style3d.style);
check("TRI name title-cased", style3d && style3d.characters[0].name === "Tri", style3d && style3d.characters[0].name);

// Trio must stay exactly 3 distinct characters (no copied descriptions).
check("trio distinct, no duplicates", trio && !hasDuplicateCharacters(trio.characters));
check("worker guard: trio 0 duplicates", duplicateCharacterCount(TRIO) === 0, duplicateCharacterCount(TRIO));

// Creator's bad live reply shape: same Look+Costume copied onto all three.
const COPIED = `CHARACTERS:
- Name: Character 1 | Look: Angry | Costume: Blue jacket, white shirt, gray pants, brown boots | Colours: Blue, white, gray, brown | Height: Average | Props: None | Position: Centre
- Name: Character 2 | Look: Angry | Costume: Blue jacket, white shirt, gray pants, brown boots | Colours: Blue, white, gray, brown | Height: Average | Props: None | Position: Left
- Name: Character 3 | Look: angry | Costume: blue jacket, white shirt, gray pants, brown boots | Colours: Blue, white, gray, brown | Height: Average | Props: None | Position: Right
PLACE: A plain black background
STYLE: 3D cartoon style`;
const copied = parseDetection(COPIED);
check("copied reply parses 3", copied && copied.characters.length === 3);
check("page duplicate warning triggers", copied && hasDuplicateCharacters(copied.characters) === true);
check("worker guard counts 2 duplicates", duplicateCharacterCount(COPIED) === 2, duplicateCharacterCount(COPIED));
check("copied reply 3D style preserved", copied && copied.style === "3D cartoon style", copied && copied.style);

// Live reply 2026-12-28: stronger prompt made the model drop the pipe format
// and write prose "NAME: description" lines. Parser must still accept them.
const PROSE = `**CHARACTERS:**
1. **TRI**: Tall, angular head, black spiky hair, pale skin, angry expression, red and blue costume with orange accents, red boots, brown bag strap, holding a blue triangle-shaped object.
2. **SQUA**: Short, yellow square head, black flat hair, serious expression, blue jacket, white shirt, blue pants, red boots, watch on left wrist.
3. **CIRL**: Short, round head, black curly hair, worried expression, blue and red hooded jacket with orange circles, dark pants, red boots, floating blue orb beside him.
**PLACE:** A plain beige background.
**STYLE:** Cartoonish and stylized.
**LIGHTING:** Bright and even.
**START FRAME:** TRI left, SQUA middle, CIRL right.
**END FRAME:** The three stand in the same positions.`;
const prose = parseDetection(PROSE);
check("prose reply parses", !!prose);
check("prose exactly 3", prose && prose.characters.length === 3, prose && prose.characters.length);
check("prose names Tri,Squa,Cirl", prose && prose.characters.map(c => c.name).join(",") === "Tri,Squa,Cirl", prose && prose.characters.map(c => c.name));
check("prose descriptions distinct", prose && new Set(prose.characters.map(c => c.look)).size === 3);
check("prose angular/square/round kept", prose && /angular/.test(prose.characters[0].look) && /square/.test(prose.characters[1].look) && /round/.test(prose.characters[2].look), prose && prose.characters.map(c => c.look));
check("prose full description preserved", prose && /triangle-shaped object/.test(prose.characters[0].look) && /floating blue orb/.test(prose.characters[2].look));
check("prose positions inferred", prose && prose.characters.map(c => c.position).join(",") === "Left,Centre,Right", prose && prose.characters.map(c => c.position));
check("prose place beige", prose && /beige/.test(prose.place), prose && prose.place);
check("prose style/lighting/start/end", prose && /cartoonish/i.test(prose.style) && /bright/i.test(prose.lighting) && /TRI left/.test(prose.startFrame) && /same positions/.test(prose.endFrame));
check("prose no duplicates", prose && !hasDuplicateCharacters(prose.characters));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
