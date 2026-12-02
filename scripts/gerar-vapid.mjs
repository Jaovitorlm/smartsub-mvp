// Gera o par de chaves VAPID para as notificações push. Uso: npm run push:vapid
import { generateVAPIDKeys } from "web-push";
const k = generateVAPIDKeys();
console.log(`NEXT_PUBLIC_VAPID_PUBLIC_KEY=${k.publicKey}\nVAPID_PRIVATE_KEY=${k.privateKey}`);
