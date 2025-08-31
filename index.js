const { Client, GatewayIntentBits, PermissionsBitField, Collection } = require("discord.js");
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildVoiceStates
  ]
});

const TOKEN = process.env.DISCORD_TOKEN; // tokeni .env dosyasında sakla!
const PREFIX = "f!";

let odalar = new Map(); // { kanalId: { sahibi, timeout } }

client.once("ready", () => {
  console.log(`Bot giriş yaptı: ${client.user.tag}`);
});

client.on("messageCreate", async (message) => {
  if (message.author.bot || !message.content.startsWith(PREFIX)) return;
  const args = message.content.slice(PREFIX.length).trim().split(/ +/);
  const command = args.shift().toLowerCase();

  // ------------------------------
  // f!yardım
  // ------------------------------
  if (command === "yardım") {
    return message.reply(
      "**Komutlar:**\n" +
      "`f!oda-oluştur <Oda İsmi>` → Sana özel ses kanalı açar.\n" +
      "`f!odaya-ekle @Kişi` → Odaya kişi eklersin.\n" +
      "Oda boş kalırsa 15 dakika içinde otomatik kapanır."
    );
  }

  // ------------------------------
  // f!oda-oluştur <Oda İsmi>
  // ------------------------------
  if (command === "oda-oluştur") {
    const odaIsmi = args.join(" ") || `Oda - ${message.author.username}`;
    const guild = message.guild;

    const channel = await guild.channels.create({
      name: odaIsmi,
      type: 2, // voice
      permissionOverwrites: [
        {
          id: guild.id,
          deny: [PermissionsBitField.Flags.Connect]
        },
        {
          id: message.author.id,
          allow: [PermissionsBitField.Flags.Connect, PermissionsBitField.Flags.ManageChannels]
        }
      ]
    });

    odalar.set(channel.id, {
      sahibi: message.author.id,
      timeout: null
    });

    return message.reply(`✅ Odan oluşturuldu: **${channel.name}**`);
  }

  // ------------------------------
  // f!odaya-ekle @Kişi
  // ------------------------------
  if (command === "odaya-ekle") {
    const guild = message.guild;
    const member = message.mentions.members.first();

    if (!member) return message.reply("❌ Birini etiketlemelisin!");

    // Sahibin odasını bul
    const oda = [...odalar.entries()].find(([id, data]) => data.sahibi === message.author.id);
    if (!oda) return message.reply("❌ Senin bir odan yok.");

    const kanal = guild.channels.cache.get(oda[0]);
    if (!kanal) return message.reply("❌ Odan bulunamadı.");

    kanal.permissionOverwrites.edit(member.id, {
      Connect: true
    });

    return message.reply(`✅ ${member.user.username} odana eklendi.`);
  }
});

// ------------------------------
// Kanal Boş Kalınca Silme
// ------------------------------
client.on("voiceStateUpdate", (oldState, newState) => {
  // Kullanıcı bir kanaldan çıktıysa
  if (oldState.channelId && odalar.has(oldState.channelId)) {
    const kanal = oldState.channel;

    // Eğer kanalda kimse kalmadıysa
    if (kanal.members.size === 0) {
      const odaData = odalar.get(kanal.id);

      // 15 dakika sayaç
      odaData.timeout = setTimeout(() => {
        kanal.delete().catch(() => {});
        odalar.delete(kanal.id);
      }, 15 * 60 * 1000);
    }
  }

  // Kullanıcı bir kanala girdiyse (ve oda listemizdeyse)
  if (newState.channelId && odalar.has(newState.channelId)) {
    const odaData = odalar.get(newState.channelId);
    if (odaData.timeout) {
      clearTimeout(odaData.timeout); // Sayaç iptal
      odaData.timeout = null;
    }
  }
});

client.login(TOKEN);
