exports.handler = async function(event) {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: "Method Not Allowed" };
  }

  const { discordId, characterName, messageText } = JSON.parse(event.body);
  const BOT_TOKEN = process.env.DISCORD_BOT_TOKEN;

  try {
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
      return { statusCode: 400, body: JSON.stringify({ error: "ไม่สามารถสร้างห้อง DM ได้ (ผู้ใช้อาจปิดรับข้อความ)" }) };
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
    return {
      statusCode: 200,
      body: JSON.stringify({ success: true, data: msgData })
    };
  } catch (error) {
    return { statusCode: 500, body: JSON.stringify({ error: error.message }) };
  }
};
