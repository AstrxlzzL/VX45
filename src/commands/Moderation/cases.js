import { SlashCommandBuilder, PermissionFlagsBits, ActionRowBuilder, ButtonBuilder, ButtonStyle, ComponentType, MessageFlags } from 'discord.js';
import { createEmbed, successEmbed } from '../../utils/embeds.js';
import { getModerationCases } from '../../utils/moderation.js';
import { logger } from '../../utils/logger.js';
import { InteractionHelper } from '../../utils/interactionHelper.js';
import { replyUserError, ErrorTypes } from '../../utils/errorHandler.js';
export default {
    data: new SlashCommandBuilder()
        .setName('cases')
        .setDescription('Ver casos de moderación y registros de auditoría')
        .setDefaultMemberPermissions(PermissionFlagsBits.ViewAuditLog)
        .setDMPermission(false)
        .addStringOption(option =>
            option.setName('filter')
                .setDescription('Filtrar casos por tipo o usuario')
                .addChoices(
                    { name: 'Todos los casos', value: 'all' },
                    { name: 'Prohibiciones', value: 'Member Banned' },
                    { name: 'patada', value: 'Member Kicked' },
                    { name: 'Tiempos de espera', value: 'Member Timed Out' },
                    { name: 'Advertencias', value: 'User Warned' }
                )
        )
        .addUserOption(option =>
            option.setName('user')
                .setDescription('Filtrar casos por usuario específico')
        )
        .addIntegerOption(option =>
            option.setName('limit')
                .setDescription('Número de casos a mostrar (predeterminado: 10)')
                .setMinValue(1)
                .setMaxValue(50)
        ),

    category: 'moderation',

    async execute(interaction, config, client) {
        const deferSuccess = await InteractionHelper.safeDefer(interaction);
        if (!deferSuccess) {
            logger.warn(`Cases interaction defer failed`, {
                userId: interaction.user.id,
                guildId: interaction.guildId,
                commandName: 'cases'
            });
            return;
        }

        try {
            const filterType = interaction.options.getString('filter') || 'all';
            const targetUser = interaction.options.getUser('user');
            const limit = interaction.options.getInteger('limit') || 10;

            const filters = {
                limit,
                action: filterType === 'all' ? undefined : filterType,
                userId: targetUser?.id
            };

            const cases = await getModerationCases(interaction.guild.id, filters);

            if (cases.length === 0) {
                throw new Error(targetUser
                    ? `No moderation cases found for ${targetUser.tag}`
                    : `No ${filterType === 'all' ? '' : filterType} cases found in this server.`
                );
            }

            const CASES_PER_PAGE = 5;
            const totalPages = Math.ceil(cases.length / CASES_PER_PAGE);
            let currentPage = 1;

            const createCasesEmbed = (page) => {
                const startIndex = (page - 1) * CASES_PER_PAGE;
                const endIndex = startIndex + CASES_PER_PAGE;
                const pageCases = cases.slice(startIndex, endIndex);

                const embed = createEmbed({
                    title: 'Casos de moderación',
                    description: ``
                });

                pageCases.forEach(case_ => {
                    const date = new Date(case_.createdAt).toLocaleDateString();
                    const time = new Date(case_.createdAt).toLocaleTimeString();

                    embed.addFields({
                        name: `Caso #${case_.caseId} - ${case_.action}`,
                        value: `**Objetivo:** ${case_.target}\n**Moderador:** ${case_.executor}\n**Fecha:** ${date} at ${time}\n**Motivo:** ${case_.reason || 'Sin motivo indicado'}`,
                        inline: false
                    });
                });

                embed.setFooter({
                    text: `Casos totales: ${cases.length} | Filtro: ${filterType}${targetUser?` | User: ${targetUser.tag}`: ''}`
                });

                return embed;
            };

            const createNavigationRow = (page) => {
                const row = new ActionRowBuilder();

                const prevButton = new ButtonBuilder()
                    .setCustomId('prev_page')
                    .setLabel('Anterior')
                    .setStyle(ButtonStyle.Secondary)
                    .setDeshabilitado(page === 1);

                const pageInfoButton = new ButtonBuilder()
                    .setCustomId('page_info')
                    .setLabel(`Página ${page}/${totalPages}`)
                    .setStyle(ButtonStyle.Primary)
                    .setDeshabilitado(true);

                const nextButton = new ButtonBuilder()
                    .setCustomId('next_page')
                    .setLabel('Siguiente')
                    .setStyle(ButtonStyle.Secondary)
                    .setDeshabilitado(page === totalPages);

                row.addComponents(prevButton, pageInfoButton, nextButton);
                return row;
            };

            const message = await interaction.editReply({
                embeds: [createCasesEmbed(currentPage)],
                components: [createNavigationRow(currentPage)]
            });

            const collector = message.createMessageComponentCollector({
                componentType: ComponentType.Button,
time: 120000
            });

            collector.on('collect', async (buttonInteraction) => {
                await buttonInteraction.deferUpdate();

                if (buttonInteraction.user.id !== interaction.user.id) {
                    await buttonInteraction.followUp({
                        content: 'No puede utilizar estos botones. Ejecute `/cases` para obtener su propia vista de caso.',
                        flags: MessageFlags.Ephemeral
                    });
                    return;
                }

                const { customId } = buttonInteraction;

                if (customId === 'prev_page' && currentPage > 1) {
                    currentPage--;
                } else if (customId === 'next_page' && currentPage < totalPages) {
                    currentPage++;
                }

                await interaction.editReply({
                    embeds: [createCasesEmbed(currentPage)],
                    components: [createNavigationRow(currentPage)]
                });
            });

            collector.on('end', async () => {
                const disabledRow = createNavigationRow(currentPage);
                disabledRow.components.forEach(button => button.setDeshabilitado(true));

                try {
                    await message.edit({
                        components: [disabledRow]
                    });
                } catch (error) {
                }
            });

        } catch (error) {
            logger.error('Error in cases command:', error);
            return await replyUserError(interaction, { type: ErrorTypes.UNKNOWN, message: 'An error occurred while retrieving moderation cases. Please try again later.' });
        }
    }
};
