import { SlashCommandBuilder } from 'discord.js';
import { createEmbed, successEmbed, infoEmbed, warningEmbed } from '../../utils/embeds.js';
import { getEconomyData, setEconomyData } from '../../utils/economy.js';
import { withErrorHandling, createError, ErrorTypes } from '../../utils/errorHandler.js';
import { InteractionHelper } from '../../utils/interactionHelper.js';

const CRIME_COOLDOWN = 60 * 60 * 1000;
const JAIL_TIME = 2 * 60 * 60 * 1000;
const FINE_RATE = 0.2;

const CRIME_TYPES = [
    { name: "carteristas", min: 100, max: 500, risk: 0.3 },
    { name: "Robo con fractura", min: 300, max: 1000, risk: 0.4 },
    { name: "Atraco a un banco", min: 1000, max: 5000, risk: 0.6 },
    { name: "robo de arte", min: 2000, max: 10000, risk: 0.7 },
    { name: "cibercrimen", min: 5000, max: 20000, risk: 0.8 },
];

export default {
    data: new SlashCommandBuilder()
        .setName('crime')
        .setDescription('Comete un delito para ganar dinero (arriesgado)')
        .addStringOption(option =>
            option
                .setName('type')
                .setDescription('Tipo de delito a cometer')
                .setRequired(true)
                .addChoices(
                    { name: 'carteristas', value: 'pickpocketing' },
                    { name: 'Robo con fractura', value: 'burglary' },
                    { name: 'Atraco a un banco', value: 'bank-heist' },
                    { name: 'robo de arte', value: 'art-theft' },
                    { name: 'cibercrimen', value: 'cybercrime' },
                )
        ),

    execute: withErrorHandling(async (interaction, config, client) => {
        await InteractionHelper.safeDefer(interaction);

            const userId = interaction.user.id;
            const guildId = interaction.guildId;
            const now = Date.now();

            const userData = await getEconomyData(client, guildId, userId);
            const lastCrime = userData.cooldowns?.crime || 0;
            const isJailed = userData.jailedUntil && userData.jailedUntil > now;

            if (isJailed) {
                const timeLeft = Math.ceil((userData.jailedUntil - now) / (1000 * 60));
                throw createError(
                    "El usuario está en la cárcel",
                    ErrorTypes.RATE_LIMIT,
                    `You're in jail for ${timeLeft} more minutes!`,
                    { jailTimeRemaining: userData.jailedUntil - now }
                );
            }

            if (now < lastCrime + CRIME_COOLDOWN) {
                const timeLeft = Math.ceil((lastCrime + CRIME_COOLDOWN - now) / (1000 * 60));
                throw createError(
                    "Tiempo de reutilización del crimen activo",
                    ErrorTypes.RATE_LIMIT,
                    `You need to wait ${timeLeft} more minutes before committing another crime.`,
                    { remaining: lastCrime + CRIME_COOLDOWN - now, cooldownType: 'crime' }
                );
            }

            const crimeType = interaction.options.getString("type").toLowerCase();
            const crime = CRIME_TYPES.find(
                c => c.name.toLowerCase().replace(/\s+/g, '-') === crimeType
            );

            if (!crime) {
                throw createError(
                    "Tipo de delito no válido",
                    ErrorTypes.VALIDATION,
                    "Please select a valid crime type.",
                    { crimeType }
                );
            }

            const isSuccess = Math.random() > crime.risk;
            const amountEarned = isSuccess
                ? Math.floor(Math.random() * (crime.max - crime.min + 1)) + crime.min
                : 0;

            userData.cooldowns = userData.cooldowns || {};
            userData.cooldowns.crime = now;

            if (isSuccess) {
                userData.wallet = (userData.wallet || 0) + amountEarned;

                await setEconomyData(client, guildId, userId, userData);

                const embed = successEmbed(
                    "¡Crimen exitoso!",
                    `¡Comprometió exitosamente ${crime.name} y ganó monedas **${amountEarned}**!`
                );

                await InteractionHelper.safeEditReply(interaction, { embeds: [embed] });
            } else {
                // Fine is based on the potential haul of the attempted crime
                const potentialHaul = Math.floor((crime.min + crime.max) / 2);
                const fine = Math.min(Math.floor(potentialHaul * FINE_RATE), userData.wallet || 0);
                userData.wallet = Math.max(0, (userData.wallet || 0) - fine);
                userData.jailedUntil = now + JAIL_TIME;

                await setEconomyData(client, guildId, userId, userData);

                const embed = warningEmbed(
                    "¡El crimen fracasó!",
                    `¡Lo atraparon mientras intentaba ${crime.name} y lo enviaron a la cárcel!` +
                    `You were fined ${fine.toLocaleString()} coins and will be in jail for 2 hours.`
                );

                await InteractionHelper.safeEditReply(interaction, { embeds: [embed] });
            }
    }, { command: 'crime' })
};
