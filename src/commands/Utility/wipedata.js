import { SlashCommandBuilder, MessageFlags } from 'discord.js';
import { createEmbed, errorEmbed, warningEmbed } from '../../utils/embeds.js';
import { getConfirmationButtons } from '../../utils/components.js';
import { logger } from '../../utils/logger.js';

import { InteractionHelper } from '../../utils/interactionHelper.js';
export default {
    slashOnly: true,
    data: new SlashCommandBuilder()
        .setName('wipedata')
        .setDescription('Elimina todos tus datos personales del bot (acción irreversible)'),

    async execute(interaction, guildConfig, client) {
        const warningMessage =
            `**ESTA ACCIÓN ES IRREVERSIBLE.**\n\n` +
            `Se eliminarán todos tus datos de este servidor, incluidos:\n` +
            `• El saldo de la cartera y el banco\n` +
            `• Los niveles y la experiencia\n` +
            `• Los objetos del inventario\n` +
            `• Las compras de la tienda\n` +
            `• La información de cumpleaños\n` +
            `• Los datos de contadores\n` +
            `• Los demás datos personales\n\n` +
            `**Esta acción no se puede deshacer. ¿Quieres continuar?**`;

        const embed = warningEmbed('Borrar todos los datos', warningMessage);

        const confirmButtons = getConfirmationButtons('wipedata');

        await InteractionHelper.safeReply(interaction, {
            embeds: [embed],
            components: [confirmButtons],
            flags: MessageFlags.Ephemeral
        });

        logger.info(`Wipedata command executed - confirmation prompt shown`, {
            userId: interaction.user.id,
            guildId: interaction.guildId
        });
    }
};
