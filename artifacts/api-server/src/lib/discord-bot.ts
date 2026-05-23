import {
  Client,
  GatewayIntentBits,
  REST,
  Routes,
  SlashCommandBuilder,
  ChannelType,
  PermissionFlagsBits,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  type Interaction,
  type TextChannel,
  type GuildMember,
  type ButtonInteraction,
  type ModalSubmitInteraction,
  type ChatInputCommandInteraction,
  type StringSelectMenuInteraction,
} from "discord.js";
import { db } from "@workspace/db";
import { productsTable, discountCodesTable, salesTable, categoriesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { logger } from "./logger";

if (!process.env.DISCORD_BOT_TOKEN) {
  logger.warn("DISCORD_BOT_TOKEN not set — Discord bot will not start");
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

// ── Slash Commands ──────────────────────────────────────────────────────────

const commands = [
  new SlashCommandBuilder()
    .setName("store")
    .setDescription("🛒 تصفح المتجر واختر المنتج المناسب"),

  new SlashCommandBuilder()
    .setName("done")
    .setDescription("✅ تأكيد إتمام عملية البيع في هذا التيكت (للمالك فقط)"),

  new SlashCommandBuilder()
    .setName("cancelled")
    .setDescription("❌ إلغاء عملية البيع في هذا التيكت (للمالك فقط)"),
].map((cmd) => cmd.toJSON());

// ── Bot Ready ───────────────────────────────────────────────────────────────

client.once("ready", async () => {
  logger.info({ tag: client.user?.tag }, "Discord bot is online");
  if (!client.user) return;

  const rest = new REST({ version: "10" }).setToken(process.env.DISCORD_BOT_TOKEN!);
  try {
    await rest.put(Routes.applicationCommands(client.user.id), { body: commands });
    logger.info("Slash commands registered globally");
  } catch (err) {
    logger.error({ err }, "Failed to register slash commands");
  }
});

// ── Helpers ─────────────────────────────────────────────────────────────────

function isOwner(member: GuildMember | null): boolean {
  if (!member) return false;
  return member.id === member.guild.ownerId;
}

async function getActiveSaleForChannel(channelId: string) {
  const [sale] = await db
    .select()
    .from(salesTable)
    .where(eq(salesTable.ticketChannelId, channelId))
    .orderBy(salesTable.createdAt);
  return sale ?? null;
}

// ── /store command: show category selector ───────────────────────────────────

async function handleStore(interaction: ChatInputCommandInteraction) {
  await interaction.deferReply({ ephemeral: true });

  const categories = await db
    .select()
    .from(categoriesTable)
    .orderBy(categoriesTable.order);

  if (categories.length === 0) {
    await interaction.editReply({ content: "❌ لا توجد منتجات متاحة حالياً." });
    return;
  }

  // Build category select menu (max 25)
  const options = categories.slice(0, 25).map((cat) =>
    new StringSelectMenuOptionBuilder()
      .setLabel(cat.name)
      .setValue(String(cat.id))
  );

  const select = new StringSelectMenuBuilder()
    .setCustomId("select_category")
    .setPlaceholder("اختر الفئة...")
    .addOptions(options);

  const row = new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(select);

  const embed = new EmbedBuilder()
    .setTitle("🛒 متجر ديسكورد")
    .setColor(0x5865f2)
    .setDescription("اختر الفئة لعرض المنتجات المتاحة");

  await interaction.editReply({ embeds: [embed], components: [row] });
}

// ── Category selected: show products ─────────────────────────────────────────

async function handleCategorySelect(interaction: StringSelectMenuInteraction) {
  await interaction.deferUpdate();
  const categoryId = parseInt(interaction.values[0]);

  const [category] = await db.select().from(categoriesTable).where(eq(categoriesTable.id, categoryId));
  const products = await db
    .select()
    .from(productsTable)
    .where(eq(productsTable.categoryId, categoryId));

  if (products.length === 0) {
    await interaction.editReply({
      content: `❌ لا توجد منتجات في فئة **${category?.name ?? ""}** حالياً.`,
      components: [],
      embeds: [],
    });
    return;
  }

  const embed = new EmbedBuilder()
    .setTitle(`🛍️ ${category?.name ?? "منتجات"}`)
    .setColor(0x5865f2)
    .setDescription("اختر المنتج الذي تريد شراءه:");

  for (const p of products.slice(0, 10)) {
    embed.addFields({
      name: p.name,
      value: `💰 **${parseFloat(p.price as string).toFixed(2)} ريال**${p.description ? `\n${p.description}` : ""}`,
      inline: true,
    });
  }

  // Build buy buttons (max 25, 5 per row)
  const rows: ActionRowBuilder<ButtonBuilder>[] = [];
  const chunks = products.slice(0, 25);
  for (let i = 0; i < chunks.length; i += 5) {
    const rowButtons = chunks.slice(i, i + 5).map((p) =>
      new ButtonBuilder()
        .setCustomId(`buy_${p.id}`)
        .setLabel(`🛒 ${p.name.slice(0, 60)}`)
        .setStyle(ButtonStyle.Primary)
    );
    rows.push(new ActionRowBuilder<ButtonBuilder>().addComponents(rowButtons));
  }

  // Add back button
  const backSelect = new StringSelectMenuBuilder()
    .setCustomId("select_category")
    .setPlaceholder("🔙 اختر فئة أخرى...");

  const allCategories = await db.select().from(categoriesTable).orderBy(categoriesTable.order);
  backSelect.addOptions(
    allCategories.slice(0, 25).map((cat) =>
      new StringSelectMenuOptionBuilder()
        .setLabel(cat.name)
        .setValue(String(cat.id))
        .setDefault(cat.id === categoryId)
    )
  );
  const backRow = new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(backSelect);

  await interaction.editReply({
    embeds: [embed],
    components: [...rows.slice(0, 4), backRow],
  });
}

// ── Buy button clicked ──────────────────────────────────────────────────────

async function handleBuyButton(interaction: ButtonInteraction, productId: number) {
  const [product] = await db.select().from(productsTable).where(eq(productsTable.id, productId));
  if (!product) {
    await interaction.reply({ content: "هذا المنتج غير موجود.", ephemeral: true });
    return;
  }

  const modal = new ModalBuilder()
    .setCustomId(`purchase_modal_${productId}`)
    .setTitle(`🛒 ${product.name.slice(0, 40)}`);

  const discountInput = new TextInputBuilder()
    .setCustomId("discount_code")
    .setLabel("كود الخصم (اختياري)")
    .setStyle(TextInputStyle.Short)
    .setRequired(false)
    .setPlaceholder("أدخل كود الخصم إن وجد — اتركه فارغاً للمتابعة بدون خصم");

  modal.addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(discountInput));
  await interaction.showModal(modal);
}

// ── Modal submit ────────────────────────────────────────────────────────────

async function handlePurchaseModal(interaction: ModalSubmitInteraction, productId: number) {
  await interaction.deferReply({ ephemeral: true });

  const [product] = await db.select().from(productsTable).where(eq(productsTable.id, productId));
  if (!product) {
    await interaction.editReply({ content: "هذا المنتج غير موجود." });
    return;
  }

  const codeInput = interaction.fields.getTextInputValue("discount_code")?.trim().toUpperCase() || null;
  let discountCodeId: number | null = null;
  let discountPercent: number | null = null;
  let codeValid = true;
  let finalPrice = parseFloat(product.price as string);
  const originalPrice = parseFloat(product.price as string);

  if (codeInput) {
    const [dc] = await db.select().from(discountCodesTable).where(eq(discountCodesTable.code, codeInput));
    if (dc) {
      discountCodeId = dc.id;
      discountPercent = parseFloat(dc.discountPercent as string);
      finalPrice = parseFloat((originalPrice * (1 - discountPercent / 100)).toFixed(2));
    } else {
      codeValid = false;
    }
  }

  const guild = interaction.guild;
  if (!guild || !interaction.member) {
    await interaction.editReply({ content: "حدث خطأ في إنشاء التيكت." });
    return;
  }

  const member = interaction.member as GuildMember;
  const ticketChannel = await guild.channels.create({
    name: `ticket-${member.user.username.replace(/[^a-z0-9]/gi, "").slice(0, 12)}-${Date.now().toString(36)}`,
    type: ChannelType.GuildText,
    permissionOverwrites: [
      { id: guild.id, deny: [PermissionFlagsBits.ViewChannel] },
      { id: member.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory] },
      { id: guild.ownerId, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory] },
    ],
  }) as TextChannel;

  const netProfit = parseFloat(product.netProfit as string);

  const [sale] = await db.insert(salesTable).values({
    productId: product.id,
    discountCodeId,
    originalPrice: String(originalPrice),
    finalPrice: String(finalPrice),
    netProfit: String(netProfit),
    status: "pending",
    ticketChannelId: ticketChannel.id,
    buyerDiscordId: member.user.id,
    buyerUsername: member.user.username,
  }).returning();

  const embed = new EmbedBuilder()
    .setTitle("🧾 طلب شراء جديد")
    .setColor(0x5865f2)
    .addFields(
      { name: "📦 المنتج", value: product.name, inline: true },
      { name: "💵 السعر الأصلي", value: `${originalPrice.toFixed(2)} ريال`, inline: true },
      { name: "\u200B", value: "\u200B", inline: true },
      { name: "🏷️ كود الخصم", value: codeInput ? (codeValid ? `\`${codeInput}\` (${discountPercent}% خصم)` : `\`${codeInput}\` ❌ غير صحيح`) : "لا يوجد", inline: true },
      { name: "💳 السعر النهائي", value: `**${finalPrice.toFixed(2)} ريال**`, inline: true },
      { name: "\u200B", value: "\u200B", inline: true },
      { name: "👤 المشتري", value: `<@${member.user.id}>`, inline: true },
      { name: "🔢 رقم الطلب", value: `#${sale.id}`, inline: true },
    )
    .setTimestamp();

  const doneRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId(`done_${sale.id}`).setLabel("✅ تأكيد البيعة").setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId(`cancel_${sale.id}`).setLabel("❌ إلغاء").setStyle(ButtonStyle.Danger),
  );

  await ticketChannel.send({
    content: `<@${guild.ownerId}> <@${member.user.id}> — طلب شراء جديد!`,
    embeds: [embed],
    components: [doneRow],
  });

  await interaction.editReply({
    content: `✅ تم فتح تيكتك: <#${ticketChannel.id}>\nسيتواصل معك البائع قريباً.`,
  });
}

// ── /done command ───────────────────────────────────────────────────────────

async function handleDone(interaction: ChatInputCommandInteraction) {
  if (!isOwner(interaction.member as GuildMember)) {
    await interaction.reply({ content: "❌ هذا الأمر للمالك فقط.", ephemeral: true });
    return;
  }

  await interaction.deferReply();
  const sale = await getActiveSaleForChannel(interaction.channelId);

  if (!sale) {
    await interaction.editReply({ content: "لم يتم العثور على طلب مرتبط بهذا التيكت." });
    return;
  }

  if (sale.status !== "pending") {
    await interaction.editReply({ content: `الطلب #${sale.id} حالته بالفعل: **${sale.status === "completed" ? "✅ مكتمل" : "❌ ملغي"}**` });
    return;
  }

  await db.update(salesTable).set({ status: "completed" }).where(eq(salesTable.id, sale.id));

  const embed = new EmbedBuilder()
    .setTitle("✅ تمت عملية البيع بنجاح!")
    .setColor(0x57f287)
    .addFields(
      { name: "رقم الطلب", value: `#${sale.id}`, inline: true },
      { name: "المبلغ النهائي", value: `${parseFloat(sale.finalPrice as string).toFixed(2)} ريال`, inline: true },
    )
    .setTimestamp();

  await interaction.editReply({ embeds: [embed] });
}

// ── /cancelled command ──────────────────────────────────────────────────────

async function handleCancelled(interaction: ChatInputCommandInteraction) {
  if (!isOwner(interaction.member as GuildMember)) {
    await interaction.reply({ content: "❌ هذا الأمر للمالك فقط.", ephemeral: true });
    return;
  }

  await interaction.deferReply();
  const sale = await getActiveSaleForChannel(interaction.channelId);

  if (!sale) {
    await interaction.editReply({ content: "لم يتم العثور على طلب مرتبط بهذا التيكت." });
    return;
  }

  if (sale.status !== "pending") {
    await interaction.editReply({ content: `الطلب #${sale.id} حالته بالفعل: **${sale.status === "completed" ? "✅ مكتمل" : "❌ ملغي"}**` });
    return;
  }

  await db.update(salesTable).set({ status: "cancelled" }).where(eq(salesTable.id, sale.id));

  const embed = new EmbedBuilder()
    .setTitle("❌ تم إلغاء الطلب")
    .setColor(0xed4245)
    .addFields({ name: "رقم الطلب", value: `#${sale.id}`, inline: true })
    .setTimestamp();

  await interaction.editReply({ embeds: [embed] });
}

// ── Button: inline done/cancel in ticket ─────────────────────────────────────

async function handleTicketButton(interaction: ButtonInteraction, action: "done" | "cancel", saleId: number) {
  if (!isOwner(interaction.member as GuildMember)) {
    await interaction.reply({ content: "❌ هذا الإجراء للمالك فقط.", ephemeral: true });
    return;
  }
  const newStatus = action === "done" ? "completed" : "cancelled";
  const [sale] = await db.select().from(salesTable).where(eq(salesTable.id, saleId));
  if (!sale || sale.status !== "pending") {
    await interaction.reply({ content: "الطلب لم يعد قيد الانتظار.", ephemeral: true });
    return;
  }
  await db.update(salesTable).set({ status: newStatus }).where(eq(salesTable.id, saleId));
  await interaction.update({
    embeds: [
      new EmbedBuilder()
        .setTitle(action === "done" ? "✅ تمت البيعة!" : "❌ تم الإلغاء")
        .setColor(action === "done" ? 0x57f287 : 0xed4245)
        .addFields({ name: "رقم الطلب", value: `#${saleId}`, inline: true }, { name: "المبلغ", value: `${parseFloat(sale.finalPrice as string).toFixed(2)} ريال`, inline: true })
        .setTimestamp(),
    ],
    components: [],
  });
}

// ── Interaction Handler ─────────────────────────────────────────────────────

client.on("interactionCreate", async (interaction: Interaction) => {
  try {
    if (interaction.isChatInputCommand()) {
      if (interaction.commandName === "store") await handleStore(interaction);
      if (interaction.commandName === "done") await handleDone(interaction);
      if (interaction.commandName === "cancelled") await handleCancelled(interaction);
    }

    if (interaction.isStringSelectMenu()) {
      if (interaction.customId === "select_category") await handleCategorySelect(interaction);
    }

    if (interaction.isButton()) {
      const buyMatch = interaction.customId.match(/^buy_(\d+)$/);
      if (buyMatch) { await handleBuyButton(interaction, parseInt(buyMatch[1])); return; }

      const doneMatch = interaction.customId.match(/^done_(\d+)$/);
      if (doneMatch) { await handleTicketButton(interaction, "done", parseInt(doneMatch[1])); return; }

      const cancelMatch = interaction.customId.match(/^cancel_(\d+)$/);
      if (cancelMatch) { await handleTicketButton(interaction, "cancel", parseInt(cancelMatch[1])); return; }
    }

    if (interaction.isModalSubmit()) {
      const match = interaction.customId.match(/^purchase_modal_(\d+)$/);
      if (match) await handlePurchaseModal(interaction, parseInt(match[1]));
    }
  } catch (err) {
    logger.error({ err }, "Discord interaction error");
    const errMsg = "حدث خطأ. حاول مجدداً.";
    if ("replied" in interaction && interaction.replied) return;
    if ("deferred" in interaction && interaction.deferred) {
      await (interaction as ButtonInteraction).editReply({ content: errMsg }).catch(() => {});
    } else {
      await (interaction as ButtonInteraction).reply({ content: errMsg, ephemeral: true }).catch(() => {});
    }
  }
});

// ── Start ───────────────────────────────────────────────────────────────────

export function startDiscordBot() {
  if (!process.env.DISCORD_BOT_TOKEN) {
    logger.warn("DISCORD_BOT_TOKEN missing — skipping Discord bot startup");
    return;
  }
  client.login(process.env.DISCORD_BOT_TOKEN).catch((err) => {
    logger.error({ err }, "Failed to login to Discord");
  });
}
