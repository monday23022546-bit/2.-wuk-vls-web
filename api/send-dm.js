export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  const { type, discordId, discordName, characterName, messageText } = req.body;
  const BOT_TOKEN = process.env.DISCORD_BOT_TOKEN;
  const PAYMENT_CHANNEL_ID = process.env.DISCORD_PAYMENT_CHANNEL_ID;

  try {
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
