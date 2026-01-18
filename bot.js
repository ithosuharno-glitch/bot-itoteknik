const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require("@whiskeysockets/baileys");
const pino = require("pino");

// --- INGATAN OTOMATIS BOT (Per-Nomor) ---
let manualChatLog = new Map(); 
const OFF_DURATION = 5 * 60 * 1000; // Libur 5 menit khusus buat orang tersebut

async function connectToWhatsApp() {
    const { state, saveCreds } = await useMultiFileAuthState('auth_info_baileys');
    
    const sock = makeWASocket({
        auth: state,
        printQRInTerminal: true, 
        logger: pino({ level: "silent" }),
        browser: ["Itoteknik Bot", "Chrome", "1.0.0"]
    });

    sock.ev.on("creds.update", saveCreds);

    sock.ev.on("messages.upsert", async (m) => {
        const msg = m.messages[0];
        if (!msg.message || msg.key.remoteJid === 'status@broadcast') return;

        const jid = msg.key.remoteJid;
        const isGroup = jid.endsWith('@g.us');
        if (isGroup) return; // Abaikan Grup

        const fromMe = msg.key.fromMe;
        const pushName = msg.pushName || "Kakak";
        
        // 1. JIKA MAS ITO CHAT MANUAL
        if (fromMe) {
            // Bot otomatis "mengingat" nomor ini agar tidak diganggu
            manualChatLog.set(jid, Date.now());
            console.log(`\x1b[33m[INFO]\x1b[0m Mas Ito chat manual ke ${pushName}. Bot OFF khusus untuknya.`);
            return; 
        }

        // 2. CEK APAKAH NOMOR INI LAGI DI-CHAT MANUAL?
        const lastTime = manualChatLog.get(jid) || 0;
        const timeElapsed = Date.now() - lastTime;

        if (timeElapsed < OFF_DURATION) {
            // Jika belum lewat 5 menit sejak Mas chat dia terakhir kali, bot DIAM
            return; 
        }

        // 3. BALAS OTOMATIS (Hanya jika tidak sedang chat manual)
        try {
            console.log(`\x1b[32m✅ [PESAN MASUK]\x1b[0m Dari: ${pushName}`);

            const pesanBalasan = `Halo *${pushName}* 👋

Terima kasih telah menghubungi *Kami*.

Pesan Kakak sudah kami terima. Mohon tunggu sebentar ya, Admin akan segera membalas secara manual. 🙏`;

            await sock.sendMessage(jid, { text: pesanBalasan });
            console.log(`\x1b[32m✅ [BERHASIL]\x1b[0m Membalas ke ${pushName}`);

        } catch (err) {
            console.log("\x1b[31m[ERROR]\x1b[0m Gagal:", err);
        }
    });

    sock.ev.on("connection.update", (update) => {
        const { connection, lastDisconnect } = update;
        if (connection === "close") {
            const shouldReconnect = lastDisconnect.error?.output?.statusCode !== DisconnectReason.loggedOut;
            if (shouldReconnect) connectToWhatsApp();
        } else if (connection === "open") {
            console.log("\n✅ BOT ITOTEKNIK ONLINE (MODE SPESIFIK)");
        }
    });
}

connectToWhatsApp().catch(err => console.log(err));
