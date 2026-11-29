import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  increment,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";

let env: RulesTestEnvironment;

const ADMIN = "adminuid";
const ANA = "anauid";
const BIA = "biauid";
const CLO = "clouid";
const NEWBIE = "newbieuid";
const BLOCKED = "blockeduid";

const chatId = [ANA, BIA].sort().join("_");

function userDoc(username: string, status: string) {
  return { username, displayName: username, status, createdAt: new Date(), lastSeen: new Date() };
}

async function seed() {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, "meta", "admin"), { uid: ADMIN });
    await setDoc(doc(db, "users", ADMIN), userDoc("admin", "approved"));
    await setDoc(doc(db, "users", ANA), userDoc("ana", "approved"));
    await setDoc(doc(db, "users", BIA), userDoc("bia", "approved"));
    await setDoc(doc(db, "users", CLO), userDoc("clo", "approved"));
    await setDoc(doc(db, "users", NEWBIE), userDoc("newbie", "pending"));
    await setDoc(doc(db, "users", BLOCKED), userDoc("blocked", "blocked"));
    await setDoc(doc(db, "chats", chatId), {
      isGroup: false,
      members: [ANA, BIA].sort(),
      name: null,
      createdBy: ANA,
      createdAt: new Date(),
      lastMessage: null,
      lastMessageAt: null,
      unread: {},
      lastReadAt: {},
    });
    await setDoc(doc(db, "chats", chatId, "messages", "m1"), {
      senderId: ANA,
      type: "text",
      text: "oi",
      createdAt: new Date(),
    });
  });
}

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-colegy",
    firestore: { rules: readFileSync("firestore.rules", "utf8") },
  });
});

afterAll(async () => {
  await env.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
});

describe("users and admin", () => {
  it("lets a new account create only a pending profile for itself", async () => {
    const db = env.authenticatedContext("freshuid").firestore();
    const base = { username: "fresh", displayName: "Fresh", createdAt: serverTimestamp(), lastSeen: serverTimestamp() };
    await assertSucceeds(setDoc(doc(db, "users", "freshuid"), { ...base, status: "pending" }));
    await assertFails(setDoc(doc(db, "users", "freshuid"), { ...base, status: "approved" }));
    await assertFails(setDoc(doc(db, "users", "someoneelse"), { ...base, status: "pending" }));
  });

  it("rejects unauthenticated access", async () => {
    await seed();
    const db = env.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(db, "users", ANA)));
    await assertFails(getDoc(doc(db, "meta", "admin")));
  });

  it("lets only the first account claim the administrator role", async () => {
    const first = env.authenticatedContext("firstuid").firestore();
    const second = env.authenticatedContext("seconduid").firestore();
    await assertFails(setDoc(doc(second, "meta", "admin"), { uid: "firstuid" }));
    await assertSucceeds(setDoc(doc(first, "meta", "admin"), { uid: "firstuid" }));
    await assertFails(setDoc(doc(second, "meta", "admin"), { uid: "seconduid" }));
    await assertFails(setDoc(doc(first, "meta", "admin"), { uid: "seconduid" }));
    await assertFails(deleteDoc(doc(first, "meta", "admin")));
  });

  it("only the administrator can change account status", async () => {
    await seed();
    const newbie = env.authenticatedContext(NEWBIE).firestore();
    const admin = env.authenticatedContext(ADMIN).firestore();
    const ana = env.authenticatedContext(ANA).firestore();

    await assertFails(updateDoc(doc(newbie, "users", NEWBIE), { status: "approved" }));
    await assertFails(updateDoc(doc(ana, "users", NEWBIE), { status: "approved" }));
    await assertSucceeds(updateDoc(doc(admin, "users", NEWBIE), { status: "approved" }));
    await assertSucceeds(updateDoc(doc(admin, "users", ANA), { status: "blocked" }));
    await assertFails(updateDoc(doc(admin, "users", ANA), { displayName: "hacked" }));
  });

  it("lets users edit only their own name and last seen", async () => {
    await seed();
    const ana = env.authenticatedContext(ANA).firestore();
    await assertSucceeds(updateDoc(doc(ana, "users", ANA), { displayName: "Ana C." }));
    await assertSucceeds(updateDoc(doc(ana, "users", ANA), { lastSeen: serverTimestamp() }));
    await assertFails(updateDoc(doc(ana, "users", ANA), { username: "other" }));
    await assertFails(updateDoc(doc(ana, "users", BIA), { displayName: "nope" }));
  });

  it("hides pending and blocked profiles from regular users", async () => {
    await seed();
    const ana = env.authenticatedContext(ANA).firestore();
    await assertSucceeds(getDoc(doc(ana, "users", BIA)));
    await assertFails(getDoc(doc(ana, "users", NEWBIE)));
    await assertSucceeds(getDocs(query(collection(ana, "users"), where("status", "==", "approved"))));
    await assertFails(getDocs(collection(ana, "users")));

    const admin = env.authenticatedContext(ADMIN).firestore();
    await assertSucceeds(getDocs(collection(admin, "users")));
  });

  it("lets pending users read only their own profile", async () => {
    await seed();
    const newbie = env.authenticatedContext(NEWBIE).firestore();
    await assertSucceeds(getDoc(doc(newbie, "users", NEWBIE)));
    await assertFails(getDoc(doc(newbie, "users", ANA)));
  });
});

describe("chats and messages", () => {
  it("blocks pending and blocked users from chats", async () => {
    await seed();
    for (const uid of [NEWBIE, BLOCKED]) {
      const db = env.authenticatedContext(uid).firestore();
      await assertFails(getDocs(query(collection(db, "chats"), where("members", "array-contains", uid))));
      await assertFails(
        setDoc(doc(db, "chats", [uid, ANA].sort().join("_")), {
          isGroup: false,
          members: [uid, ANA].sort(),
          createdBy: uid,
          createdAt: serverTimestamp(),
        }),
      );
    }
  });

  it("creates direct chats only with the canonical id", async () => {
    await seed();
    const ana = env.authenticatedContext(ANA).firestore();
    const id = [ANA, CLO].sort().join("_");
    const data = {
      isGroup: false,
      members: [ANA, CLO].sort(),
      name: null,
      createdBy: ANA,
      createdAt: serverTimestamp(),
      lastMessage: null,
      lastMessageAt: null,
      unread: {},
      lastReadAt: {},
    };
    await assertFails(setDoc(doc(ana, "chats", "random-id"), data));
    await assertSucceeds(setDoc(doc(ana, "chats", id), data));
  });

  it("allows reading a missing chat document but not other people's chats", async () => {
    await seed();
    const ana = env.authenticatedContext(ANA).firestore();
    const clo = env.authenticatedContext(CLO).firestore();
    await assertSucceeds(getDoc(doc(ana, "chats", [ANA, CLO].sort().join("_"))));
    await assertSucceeds(getDoc(doc(ana, "chats", chatId)));
    await assertFails(getDoc(doc(clo, "chats", chatId)));
    await assertFails(getDocs(query(collection(clo, "chats"), where("members", "array-contains", ANA))));
  });

  it("creates groups with a name and members", async () => {
    await seed();
    const ana = env.authenticatedContext(ANA).firestore();
    const base = {
      isGroup: true,
      members: [ANA, BIA, CLO],
      createdBy: ANA,
      createdAt: serverTimestamp(),
      lastMessage: null,
      lastMessageAt: null,
      unread: {},
      lastReadAt: {},
    };
    await assertSucceeds(setDoc(doc(collection(ana, "chats")), { ...base, name: "Turma" }));
    await assertFails(setDoc(doc(collection(ana, "chats")), { ...base, name: "" }));
    await assertFails(setDoc(doc(collection(ana, "chats")), { ...base, name: "x", createdBy: BIA }));
  });

  it("lets members send messages and update chat summary atomically", async () => {
    await seed();
    const bia = env.authenticatedContext(BIA).firestore();
    const batch = writeBatch(bia);
    batch.set(doc(collection(bia, "chats", chatId, "messages")), {
      senderId: BIA,
      type: "text",
      text: "oi Ana",
      createdAt: serverTimestamp(),
    });
    batch.update(doc(bia, "chats", chatId), {
      lastMessage: { text: "oi Ana", type: "text", senderId: BIA },
      lastMessageAt: serverTimestamp(),
      [`unread.${ANA}`]: increment(1),
    });
    await assertSucceeds(batch.commit());

    await assertSucceeds(
      updateDoc(doc(bia, "chats", chatId), {
        [`unread.${BIA}`]: 0,
        [`lastReadAt.${BIA}`]: serverTimestamp(),
      }),
    );
  });

  it("prevents spoofing the sender, editing and deleting messages", async () => {
    await seed();
    const bia = env.authenticatedContext(BIA).firestore();
    await assertFails(
      addDoc(collection(bia, "chats", chatId, "messages"), {
        senderId: ANA,
        type: "text",
        text: "forged",
        createdAt: serverTimestamp(),
      }),
    );
    await assertFails(updateDoc(doc(bia, "chats", chatId, "messages", "m1"), { text: "edited" }));
    await assertFails(deleteDoc(doc(bia, "chats", chatId, "messages", "m1")));
  });

  it("keeps outsiders away from messages", async () => {
    await seed();
    const clo = env.authenticatedContext(CLO).firestore();
    const ana = env.authenticatedContext(ANA).firestore();
    await assertSucceeds(getDocs(collection(ana, "chats", chatId, "messages")));
    await assertFails(getDocs(collection(clo, "chats", chatId, "messages")));
    await assertFails(
      addDoc(collection(clo, "chats", chatId, "messages"), {
        senderId: CLO,
        type: "text",
        text: "intruder",
        createdAt: serverTimestamp(),
      }),
    );
  });

  it("does not let members change the member list", async () => {
    await seed();
    const ana = env.authenticatedContext(ANA).firestore();
    await assertFails(updateDoc(doc(ana, "chats", chatId), { members: [ANA, BIA, CLO] }));
  });
});

describe("calls", () => {
  const offer = { type: "offer", sdp: "v=0" };

  async function ringing(db: ReturnType<RulesTestEnvironment["authenticatedContext"]>["firestore"] extends () => infer R ? R : never) {
    const callRef = doc(collection(db, "calls"));
    await setDoc(callRef, {
      callerId: ANA,
      callerName: "Ana",
      calleeId: BIA,
      type: "video",
      status: "ringing",
      offer,
      createdAt: serverTimestamp(),
    });
    return callRef.id;
  }

  it("runs a full offer/answer exchange between two participants", async () => {
    await seed();
    const ana = env.authenticatedContext(ANA).firestore();
    const bia = env.authenticatedContext(BIA).firestore();
    const id = await ringing(ana);

    await assertSucceeds(
      getDocs(query(collection(bia, "calls"), where("calleeId", "==", BIA), where("status", "==", "ringing"))),
    );
    await assertSucceeds(updateDoc(doc(bia, "calls", id), { answer: { type: "answer", sdp: "v=0" }, status: "active" }));
    await assertSucceeds(addDoc(collection(bia, "calls", id, "candidates"), { from: "callee", candidate: { candidate: "x" } }));
    await assertSucceeds(addDoc(collection(ana, "calls", id, "candidates"), { from: "caller", candidate: { candidate: "y" } }));
    await assertSucceeds(getDocs(query(collection(ana, "calls", id, "candidates"), where("from", "==", "callee"))));
    await assertSucceeds(updateDoc(doc(ana, "calls", id), { status: "ended" }));
  });

  it("keeps calls private to the two participants", async () => {
    await seed();
    const ana = env.authenticatedContext(ANA).firestore();
    const clo = env.authenticatedContext(CLO).firestore();
    const id = await ringing(ana);

    await assertFails(getDoc(doc(clo, "calls", id)));
    await assertFails(updateDoc(doc(clo, "calls", id), { status: "ended" }));
    await assertFails(addDoc(collection(clo, "calls", id, "candidates"), { from: "caller", candidate: {} }));
    await assertFails(getDocs(collection(clo, "calls", id, "candidates")));
  });

  it("does not allow impersonating the caller or tampering with the offer", async () => {
    await seed();
    const clo = env.authenticatedContext(CLO).firestore();
    const ana = env.authenticatedContext(ANA).firestore();
    await assertFails(
      setDoc(doc(collection(clo, "calls")), {
        callerId: ANA,
        callerName: "Ana",
        calleeId: BIA,
        type: "audio",
        status: "ringing",
        offer,
        createdAt: serverTimestamp(),
      }),
    );
    const id = await ringing(ana);
    await assertFails(updateDoc(doc(ana, "calls", id), { offer: { type: "offer", sdp: "evil" } }));
  });

  it("blocks calls from unapproved accounts", async () => {
    await seed();
    const newbie = env.authenticatedContext(NEWBIE).firestore();
    await assertFails(
      setDoc(doc(collection(newbie, "calls")), {
        callerId: NEWBIE,
        callerName: "n",
        calleeId: BIA,
        type: "audio",
        status: "ringing",
        offer,
        createdAt: serverTimestamp(),
      }),
    );
  });
});

describe("inline media in messages", () => {
  const tinyJpeg = "data:image/jpeg;base64,/9j/4AAQSkZJRg==";
  const tinyAudio = "data:audio/webm;codecs=opus;base64,GkXfo0AgQoaBAUL3gQFC";

  function message(overrides: Record<string, unknown>) {
    return {
      senderId: BIA,
      type: "text",
      text: "",
      createdAt: serverTimestamp(),
      ...overrides,
    };
  }

  it("lets members send photos and voice notes as data URLs", async () => {
    await seed();
    const bia = env.authenticatedContext(BIA).firestore();
    const messages = collection(bia, "chats", chatId, "messages");
    await assertSucceeds(addDoc(messages, message({ type: "image", mediaData: tinyJpeg, width: 10, height: 10 })));
    await assertSucceeds(addDoc(messages, message({ type: "audio", mediaData: tinyAudio, duration: 3 })));
  });

  it("rejects media that is not an image or audio data URL", async () => {
    await seed();
    const bia = env.authenticatedContext(BIA).firestore();
    const messages = collection(bia, "chats", chatId, "messages");
    await assertFails(addDoc(messages, message({ type: "image", mediaData: "data:text/html;base64,PGgxPg==" })));
    await assertFails(addDoc(messages, message({ type: "image", mediaData: "https://evil.example/x.jpg" })));
    await assertFails(addDoc(messages, message({ type: "audio", mediaData: tinyJpeg })));
    await assertFails(addDoc(messages, message({ type: "image" })));
  });

  it("rejects media larger than the limit so documents stay under Firestore's 1 MiB cap", async () => {
    await seed();
    const bia = env.authenticatedContext(BIA).firestore();
    const messages = collection(bia, "chats", chatId, "messages");
    const huge = "data:image/jpeg;base64," + "A".repeat(960_000);
    await assertFails(addDoc(messages, message({ type: "image", mediaData: huge })));
  });

  it("does not let text messages carry media", async () => {
    await seed();
    const bia = env.authenticatedContext(BIA).firestore();
    const messages = collection(bia, "chats", chatId, "messages");
    await assertFails(addDoc(messages, message({ type: "text", text: "oi", mediaData: tinyJpeg })));
  });

  it("keeps media private to the chat members", async () => {
    await seed();
    const bia = env.authenticatedContext(BIA).firestore();
    const clo = env.authenticatedContext(CLO).firestore();
    const newbie = env.authenticatedContext(NEWBIE).firestore();
    const ref = await addDoc(collection(bia, "chats", chatId, "messages"), message({ type: "image", mediaData: tinyJpeg }));
    await assertSucceeds(getDoc(doc(env.authenticatedContext(ANA).firestore(), "chats", chatId, "messages", ref.id)));
    await assertFails(getDoc(doc(clo, "chats", chatId, "messages", ref.id)));
    await assertFails(
      addDoc(collection(newbie, "chats", chatId, "messages"), message({ senderId: NEWBIE, type: "image", mediaData: tinyJpeg })),
    );
  });
});

describe("profile photos, wallpaper and stickers", () => {
  const jpeg = "data:image/jpeg;base64,/9j/4AAQSkZJRg==";
  const webp = "data:image/webp;base64,UklGRg==";
  const gif = "data:image/gif;base64,R0lGODlhAQABAAAAACw=";

  it("lets people set, change and remove only their own profile photo", async () => {
    await seed();
    const ana = env.authenticatedContext(ANA).firestore();
    await assertSucceeds(updateDoc(doc(ana, "users", ANA), { photoData: jpeg }));
    await assertSucceeds(updateDoc(doc(ana, "users", ANA), { photoData: deleteField() }));
    await assertFails(updateDoc(doc(ana, "users", BIA), { photoData: jpeg }));
  });

  it("rejects profile photos that are not small JPEG data URLs", async () => {
    await seed();
    const ana = env.authenticatedContext(ANA).firestore();
    await assertFails(updateDoc(doc(ana, "users", ANA), { photoData: "https://evil.example/a.jpg" }));
    await assertFails(updateDoc(doc(ana, "users", ANA), { photoData: "data:image/svg+xml;base64,PHN2Zz4=" }));
    await assertFails(updateDoc(doc(ana, "users", ANA), { photoData: "data:image/jpeg;base64," + "A".repeat(61_000) }));
  });

  it("shows profile photos to approved contacts but not to pending accounts", async () => {
    await seed();
    const ana = env.authenticatedContext(ANA).firestore();
    await assertSucceeds(updateDoc(doc(ana, "users", ANA), { photoData: jpeg }));
    const bia = env.authenticatedContext(BIA).firestore();
    const snap = await assertSucceeds(getDoc(doc(bia, "users", ANA)));
    if (snap.data()?.photoData !== jpeg) throw new Error("photo not visible to contact");
    await assertFails(getDoc(doc(env.authenticatedContext(NEWBIE).firestore(), "users", ANA)));
  });

  it("keeps chat wallpaper private to its owner and validates it", async () => {
    await seed();
    const ana = env.authenticatedContext(ANA).firestore();
    const bia = env.authenticatedContext(BIA).firestore();
    await assertSucceeds(setDoc(doc(ana, "userSettings", ANA), { wallpaper: { kind: "preset", value: "rosa" } }));
    await assertSucceeds(setDoc(doc(ana, "userSettings", ANA), { wallpaper: { kind: "image", value: jpeg } }));
    await assertSucceeds(getDoc(doc(ana, "userSettings", ANA)));
    await assertFails(getDoc(doc(bia, "userSettings", ANA)));
    await assertFails(setDoc(doc(bia, "userSettings", ANA), { wallpaper: { kind: "preset", value: "rosa" } }));
    await assertFails(setDoc(doc(ana, "userSettings", ANA), { wallpaper: { kind: "image", value: "https://evil.example/x.jpg" } }));
    await assertFails(setDoc(doc(ana, "userSettings", ANA), { wallpaper: { kind: "image", value: "data:image/jpeg;base64," + "A".repeat(330_000) } }));
    await assertFails(setDoc(doc(ana, "userSettings", ANA), { wallpaper: { kind: "script", value: "x" } }));
    await assertFails(setDoc(doc(env.authenticatedContext(NEWBIE).firestore(), "userSettings", NEWBIE), { wallpaper: { kind: "preset", value: "rosa" } }));
  });

  it("lets people keep their own custom stickers, privately and within size limits", async () => {
    await seed();
    const ana = env.authenticatedContext(ANA).firestore();
    const bia = env.authenticatedContext(BIA).firestore();
    const ref = await assertSucceeds(addDoc(collection(ana, "users", ANA, "stickers"), { data: webp, createdAt: serverTimestamp() }));
    await assertSucceeds(getDocs(collection(ana, "users", ANA, "stickers")));
    await assertFails(getDocs(collection(bia, "users", ANA, "stickers")));
    await assertFails(addDoc(collection(bia, "users", ANA, "stickers"), { data: webp, createdAt: serverTimestamp() }));
    await assertFails(addDoc(collection(ana, "users", ANA, "stickers"), { data: gif, createdAt: serverTimestamp() }));
    await assertFails(addDoc(collection(ana, "users", ANA, "stickers"), { data: "data:image/png;base64," + "A".repeat(210_000), createdAt: serverTimestamp() }));
    await assertFails(deleteDoc(doc(bia, "users", ANA, "stickers", ref.id)));
    await assertSucceeds(deleteDoc(doc(ana, "users", ANA, "stickers", ref.id)));
  });

  it("accepts sticker and GIF messages and rejects malformed ones", async () => {
    await seed();
    const bia = env.authenticatedContext(BIA).firestore();
    const messages = collection(bia, "chats", chatId, "messages");
    const base = { senderId: BIA, createdAt: serverTimestamp() };
    await assertSucceeds(addDoc(messages, { ...base, type: "sticker", text: "😂" }));
    await assertSucceeds(addDoc(messages, { ...base, type: "sticker", text: "", mediaData: webp }));
    await assertSucceeds(addDoc(messages, { ...base, type: "image", text: "", mediaData: gif }));
    await assertFails(addDoc(messages, { ...base, type: "sticker", text: "" }));
    await assertFails(addDoc(messages, { ...base, type: "sticker", text: "x".repeat(17) }));
    await assertFails(addDoc(messages, { ...base, type: "sticker", text: "", mediaData: gif }));
    await assertFails(addDoc(messages, { ...base, type: "sticker", text: "", mediaData: "data:image/webp;base64," + "A".repeat(210_000) }));
  });
});
