import { getColor } from '../../config/bot.js';
import { SlashCommandBuilder, PermissionFlagsBits, MessageFlags, ChannelType } from 'discord.js';
import { createEmbed, successEmbed } from '../../utils/embeds.js';
import { logger } from '../../utils/logger.js';

import { handleCreate } from './modules/serverstats_create.js';
import { handleList } from './modules/serverstats_list.js';
import { handleUpdate } from './modules/serverstats_update.js';
import { handleDelete } from './modules/serverstats_delete.js';

import { InteractionHelper } from '../../utils/interactionHelper.js';
import { replyUserError, ErrorTypes } from '../../utils/errorHandler.js';
export default {
    data: new SlashCommandBuilder()
        .setName("serverstats")
        .setDescription("Administre estadísticas del servidor que rastrean el recuento de miembros y los datos del canal.")
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
        .addSubcommand(subcommand =>
            subcommand
                .setName("create")
                .setDescription("Crear un nuevo canal de seguimiento de estadísticas en una categoría")
                .addStringOption(option =>
                    option
                        .setName("type")
                        .setDescription("El tipo de estadísticas a seguir")
                        .setRequired(true)
                        .addChoices(
                            { name: "miembros + robots", value: "members" },
                            { name: "miembros solos", value: "members_only" },
                            { name: "robots solitarios", value: "bots" }
                        )
                )
                .addStringOption(option =>
                    option
                        .setName("channel_type")
                        .setDescription("El tipo de canal que se creará para este rastreador.")
                        .setRequired(true)
                        .addChoices(
                            { name: "canal de voz (recomendado)", value: "voice" },
                            { name: "canal de texto", value: "text" }
                        )
                )
                .addChannelOption(option =>
                    option
                        .setName("category")
                        .setDescription("La categoría donde se creará el canal de seguimiento de estadísticas.")
                        .setRequired(true)
                        .addChannelTypes(ChannelType.GuildCategory)
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName("list")
                .setDescription("Enumere todos los rastreadores de estadísticas para este servidor")
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName("update")
                .setDescription("Actualizar un rastreador de estadísticas existentes")
                .addStringOption(option =>
                    option
                        .setName("counter-id")
                        .setDescription("El ID del rastreador a actualizar.")
                        .setRequired(true)
                )
                .addStringOption(option =>
                    option
                        .setName("type")
                        .setDescription("El nuevo tipo de rastreador")
                        .setRequired(false)
                        .addChoices(
                            { name: "miembros + robots", value: "members" },
                            { name: "miembros solos", value: "members_only" },
                            { name: "robots solitarios", value: "bots" }
                        )
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName("delete")
                .setDescription("Eliminar un rastreador de estadísticas existentes")
                .addStringOption(option =>
                    option
                        .setName("counter-id")
                        .setDescription("El ID del rastreador a eliminar.")
                        .setRequired(true)
                )
        ),

    async execute(interaction, guildConfig, client) {
        const subcommand = interaction.options.getSubcommand();

        switch (subcommand) {
            case "create":
                await handleCreate(interaction, client);
                break;
            case "list":
                await handleList(interaction, client);
                break;
            case "update":
                await handleUpdate(interaction, client);
                break;
            case "delete":
                await handleDelete(interaction, client);
                break;
            default:
                await replyUserError(interaction, { type: ErrorTypes.VALIDATION, message: 'Subcomando desconocido.' });
        }
    }
};
