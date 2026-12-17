export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
  const { type, action, discordId, discord_id, characterName, character_name, messageText, text } = body;
  
  const BOT_TOKEN = process.env.DISCORD_BOT_TOKEN;
  const PAYMENT_CHANNEL_ID = process.env.DISCORD_PAYMENT_CHANNEL_ID;
  const CEO_ID = "1368003157040566404";
  const DISCORD_API = "https://discord.com";

  const targetId = String(discordId || discord_id || "").trim();
  const charName = characterName || character_name || "ผู้สมัคร";
  const msgContent = messageText || text || "";

  try {
    // 1. กรณีประกาศจ่ายค่าเทอมลงห้องเซิร์ฟเวอร์ (#ยืนยันการชำระเงิน)
    const isPaymentAnnounce = 
      type === "payment_slip" ||
      type === "server_payment" ||
      type === "approve_payment" || 
      type === "payment_approved" ||
      type === "payment" || 
      action === "approve_payment" ||
      msgContent.includes("จ่ายค่าเทอม");

    if (isPaymentAnnounce && PAYMENT_CHANNEL_ID) {
      const announceText = msgContent || `🎓 **ยืนยันการชำระเงินเรียบร้อย!**\nผู้สมัคร <@${targetId}> (**${charName}**) **จ่ายค่าเทอม 1 แล้ว**`;
      
      const chRes = await fetch(`${DISCORD_API}/channels/${PAYMENT_CHANNEL_ID}/messages`, {
        method: "POST",
        headers: {
          "Authorization": `Bot ${BOT_TOKEN}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ content: announceText })
      });

      const chData = await chRes.json();
      if (!chRes.ok) {
        return res.status(400).json({ error: "ส่งเข้าห้องไม่สำเร็จ", details: chData });
      }
      return res.status(200).json({ success: true, data: chData });
    }

    // 2. กรณีส่งสลิปเข้า DM CEO หรือเรียกคิวสัมภาษณ์เข้า DM ผู้สมัคร
    const dmRecipient = (type === "slip_to_ceo" || type === "ceo_slip") ? CEO_ID : targetId;

    const dmChannelRes = await fetch(`${DISCORD_API}/users/@me/channels`, {
      method: "POST",
      headers: {
        "Authorization": `Bot ${BOT_TOKEN}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ recipient_id: dmRecipient })
    });
    const dmChannel = await dmChannelRes.json();

    if (!dmChannel.id) {
      return res.status(400).json({ error: "เปิดห้อง DM ไม่ได้ (ผู้ใช้อาจปิดรับ DM)" });
    }

    const msgRes = await fetch(`${DISCORD_API}/channels/${dmChannel.id}/messages`, {
      method: "POST",
      headers: {
        "Authorization": `Bot ${BOT_TOKEN}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        embeds: [{
          title: "📢 แจ้งเตือนจากโปรเจกต์ 𝓦.𝓤.𝓚 ⱽ·ᴸ·ˢ",
          description: msgContent || `สวัสดีคุณ **${charName}** มีการอัปเดตสถานะใหม่ในระบบ`,
          color: 5814783
        }]
      })
    });

    return res.status(200).json({ success: true, data: await msgRes.json() });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}
