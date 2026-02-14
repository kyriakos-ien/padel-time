import { logger } from '../utils/logger';

/**
 * Calculate points for a match result
 * This is a placeholder implementation - actual level-based formula TBD
 * 
 * @param winnerLevel - Average level of winning team
 * @param loserLevel - Average level of losing team
 * @param matchType - Type of match (EVENT or PRIVATE)
 * @returns Points to award to winners (and deduct from losers if negative points are used)
 */
export function calculatePoints(
    winnerLevel: number,
    loserLevel: number,
    matchType: 'EVENT' | 'PRIVATE' = 'EVENT'
): number {
    // Placeholder implementation
    // TODO: Implement actual level-based formula when provided
    
    // For now, use a simple formula:
    // Base points: 10
    // Level difference bonus: (winnerLevel - loserLevel) * 2
    // Minimum points: 5, Maximum points: 30
    
    const levelDiff = winnerLevel - loserLevel;
    let points = 10 + (levelDiff * 2);
    
    // Clamp between 5 and 30
    points = Math.max(5, Math.min(30, points));
    
    // Round to nearest integer
    points = Math.round(points);
    
    logger.info('Calculating match points', {
        winnerLevel,
        loserLevel,
        matchType,
        levelDiff,
        points
    });
    
    return points;
}

/**
 * Calculate average level of a team
 * @param playerLevels - Array of player levels
 * @returns Average level (rounded to 1 decimal)
 */
export function calculateAverageLevel(playerLevels: number[]): number {
    if (playerLevels.length === 0) return 1;
    
    const sum = playerLevels.reduce((acc, level) => acc + level, 0);
    const average = sum / playerLevels.length;
    
    return Math.round(average * 10) / 10; // Round to 1 decimal
}
