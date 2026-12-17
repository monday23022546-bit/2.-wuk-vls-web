export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  const { type, discordId, discordName, characterName, messageText } = req.body;
  const BOT_TOKEN = process.env.DISCORD_BOT_TOKEN;
  const PAYMENT_CHANNEL_ID = process.env.DISCORD_PAYMENT_CHANNEL_ID;

  try {
    // กรณีที่ 0: ผู้สมัครแจ้งโอนเงินพร้อมแนบสลิป -> ส่งเข้าห้อง Discord ชำระเงิน
    if (type === "payment_slip") {
      if (!BOT_TOKEN || !PAYMENT_CHANNEL_ID) {
        return res.status(500).json({ error: "ยังไม่ได้ตั้งค่า DISCORD_BOT_TOKEN / DISCORD_PAYMENT_CHANNEL_ID ใน Vercel" });
      }

      const userId = String(discordId || "").trim();
      if (!/^\d{17,20}$/.test(userId)) {
        return res.status(400).json({ error: "Discord ID ไม่ถูกต้อง" });
      }

      const charName = String(characterName || "").trim();
      if (!charName || charName.length > 100) {
        return res.status(400).json({ error: "ชื่อตัวละครไม่ถูกต้อง (1-100 ตัวอักษร)" });
      }
      const safeCharName = charName.replace(/[\\*_~`|>]/g, "\\$&");

      const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+=*)$/.exec(String(req.body.slipImage || ""));
      if (!match) {
        return res.status(400).json({ error: "ไฟล์สลิปไม่ถูกต้อง (รองรับ JPG, PNG, WEBP)" });
      }
      const imageBuffer = Buffer.from(match[2], "base64");
      if (imageBuffer.length === 0 || imageBuffer.length > 3 * 1024 * 1024) {
        return res.status(413).json({ error: "ไฟล์สลิปมีขนาดใหญ่เกินไป" });
      }

      const mimeType = match[1];
      const extension = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }[mimeType];
      const fileName = `slip-${userId}-${Date.now()}.${extension}`;

      const form = new FormData();
      form.append("payload_json", JSON.stringify({
        content: `<@${userId}> จ่ายค่าเทอม 1 แล้ว`,
        allowed_mentions: { users: [userId] },
        embeds: [{
          title: "🧾 แจ้งโอนเงินค่าเทอม 1 — 𝓦.𝓤.𝓚 ⱽ·ᴸ·ˢ",
          description: `ผู้ใช้งาน: <@${userId}>\nDiscord ID: \`${userId}\`\nตัวละคร: **${safeCharName}**\nสถานะ: **จ่ายค่าเทอม 1 แล้ว**`,
          color: 65382,
          image: { url: `attachment://${fileName}` },
          timestamp: new Date().toISOString(),
          footer: { text: "ระบบแจ้งโอนอัตโนมัติ W.U.K V·L·S" }
        }],
        attachments: [{ id: 0, filename: fileName, description: "สลิปโอนเงิน" }]
      }));
      form.append("files[0]", new Blob([imageBuffer], { type: mimeType }), fileName);

      const slipRes = await fetch(`https://discord.com/api/v10/channels/${PAYMENT_CHANNEL_ID}/messages`, {
        method: "POST",
        headers: { "Authorization": `Bot ${BOT_TOKEN}` },
        body: form
      });
      const slipData = await slipRes.json().catch(() => ({}));
      if (!slipRes.ok) {
        return res.status(502).json({ error: slipData.message || "ส่งสลิปเข้า Discord ไม่สำเร็จ" });
      }
      return res.status(200).json({ success: true, messageId: slipData.id });
    }

    // กรณีที่ 1: แจ้งเตือนการจ่ายไวลิสในห้องดิสเซิร์ฟเวอร์
    if (type === "server_payment") {
      if (!PAYMENT_CHANNEL_ID) {
        return res.status(400).json({ error: "ยังไม่ได้ตั้งค่า DISCORD_PAYMENT_CHANNEL_ID ใน Vercel" });
      }

      const displayUser = discordId ? `<@${discordId}> (${discordName})` : discordName;
      const channelRes = await fetch(`https://discord.com/api/v10/channels/${PAYMENT_CHANNEL_ID}/messages`, {
        method: "POST",
        headers: {
          "Authorization": `Bot ${BOT_TOKEN}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          content: `${displayUser} **จ่ายค่าเทอม 1 แล้ว**`,
          embeds: [{
            title: "🎓 ยืนยันการชำระค่าไวลิส 𝓦.𝓤.𝓚 ⱽ·ᴸ·ˢ",
            description: `ผู้ใช้งาน: ${displayUser}\nตัวละคร: **${characterName}**\nสถานะ: **จ่ายค่าเทอม 1 แล้ว**`,
            color: 65382,
            footer: { text: "ระบบอัตโนมัติ W.U.K V·L·S" }
          }]
        })
      });

      const channelData = await channelRes.json();
      return res.status(200).json({ success: true, data: channelData });
    }

    // กรณีที่ 2: ส่งข้อความส่วนตัว (DM) เรียกคิวสัมภาษณ์
    const dmChannelRes = await fetch("https://discord.com/api/v10/users/@me/channels", {
      method: "POST",
      headers: {
        "Authorization": `Bot ${BOT_TOKEN}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ recipient_id: discordId })
    });
    const dmChannel = await dmChannelRes.json();

    if (!dmChannel.id) {
      return res.status(400).json({ error: "ไม่สามารถสร้างห้อง DM ได้ (ผู้ใช้อาจปิดรับข้อความ)" });
    }

    const msgRes = await fetch(`https://discord.com/api/v10/channels/${dmChannel.id}/messages`, {
      method: "POST",
      headers: {
        "Authorization": `Bot ${BOT_TOKEN}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        embeds: [{
          title: "📢 แจ้งเตือนจากโปรเจกต์ 𝓦.𝓤.𝓚 ⱽ·ᴸ·ˢ",
          description: `สวัสดีคุณ **${characterName}**\n\n${messageText}`,
          color: 5814783,
          footer: { text: "ระบบอัตโนมัติ W.U.K V·L·S" }
        }]
      })
    });

    const msgData = await msgRes.json();
    return res.status(200).json({ success: true, data: msgData });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}
