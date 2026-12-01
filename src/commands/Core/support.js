import { SlashCommandBuilder, ButtonBuilder, ButtonStyle, ActionRowBuilder, MessageFlags } from 'discord.js';
import { createEmbed } from '../../utils/embeds.js';
import { logger } from '../../utils/logger.js';

import { InteractionHelper } from '../../utils/interactionHelper.js';
const SUPPORT_SERVER_URL = "https://discord.gg/QnWNz2dKCE";
export default {
    data: new SlashCommandBuilder()
    .setName("support")
    .setDescription("Obtén el enlace del servidor de soporte"),

  async execute(interaction) {
    try {
      const supportButton = new ButtonBuilder()
        .setLabel("Unirse al servidor de soporte")
        .setStyle(ButtonStyle.Link)
        .setURL(SUPPORT_SERVER_URL);

      const actionRow = new ActionRowBuilder().addComponents(supportButton);

      await InteractionHelper.safeReply(interaction, {
        embeds: [
          createEmbed({ title: "Ayuda", description: "Únete al servidor de soporte para recibir ayuda, informar errores o sugerir funciones. Si personalizas el bot, actualiza el enlace en el código." }),
        ],
        components: [actionRow],
        flags: MessageFlags.Ephemeral,
      });
    } catch (error) {
      logger.error('Support command error:', error);

      try {
        return await InteractionHelper.safeReply(interaction, {
          embeds: [createEmbed({ title: 'Error del sistema', description: 'No se pudo mostrar la información de soporte.', color: 'error' })],
          flags: MessageFlags.Ephemeral,
        });
      } catch (replyError) {
        logger.error('Failed to send error reply:', replyError);
      }
    }
  },
};
