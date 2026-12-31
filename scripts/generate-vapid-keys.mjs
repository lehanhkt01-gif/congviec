import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const webpush = require("web-push");

const vapidKeys = webpush.generateVAPIDKeys();

console.log(`NEXT_PUBLIC_VAPID_PUBLIC_KEY="${vapidKeys.publicKey}"`);
console.log(`VAPID_PRIVATE_KEY="${vapidKeys.privateKey}"`);
console.log(`VAPID_SUBJECT="mailto:lehanhkt01@gmail.com"`);
