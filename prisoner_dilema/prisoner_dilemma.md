# Prisoner's Dilemma Situation

This note describes creation of a world based on the prisoner's dilemma where we shall try to emulate behaviors of evolution and life in general to model population behaviours based on interactions.

## The Basic Game
The game ia a two player game. Each player has two options. One to cooperate and the other to defect. Their payoffs for each action would be:

| Player A \ Player B | Cooperate | Defect |
|---------------------|-----------|--------|
| **Cooperate**       | (3, 3)    | (0, 5) |
| **Defect**          | (5, 0)    | (1, 1) |

This is one round of the game. Of course, it can be easily noted, that if the other player cooperates, defecting pays more (5) than cooperating (3). Similarly, if the other player defects, defecting pays more (1) than cooperating (0). Hence, it must be right to defect at each round. Note however, that by the same logic, if each of the players defect, they all end up with an average score of 1 while they could have reached an average score of 3 with all cooperating. In what follows, we use this simple game as a type of interaction between the games.

## The species
In the game, we are interested in 10 basic species:
### Species 1: Always cooperate
Individuals of this species will always cooperate in the game no matter what. These are the ultimate symbiotes.
### Species 2: Always defect
Individuals of this species will always defect in the game no matter what. These are the ultimate parasites.
### Species 3: Tit for tat
Individuals of this species will alwayes cooperate unless they are faced with defection. In that case, in the next move, they defect. If further defected, they will keep on defecting. But if at any point, the individuals face a cooperation, they would return to cooperating.
### Species 4: Tit for two tats
Indicviduals of this species will defect only when faced with two defections. Then they defect on until the other party cooperates twice and only then do they return to cooperating again with the cycle arising anew.
### Species 5: Tat for tit
Indiividuals of this species will always defect unless faced with cooperation in which case, they return to cooperating unless the other side defects in which case it returns to defecting.
### Species 6: Tat for two tits
Individuals of this species will always defect unless faced with two cooperations, in which case, they return to cooperaign unless faced with two defections in which case it returns to defecting.
### Species 7: Fully Random
Individuals of this species will always randomly choose between cooperation and defection each with probabilty 0.5
### Species 8: Semi-random cooperating
Individuals of this species will cooperate half of the time and randomly select between cooperation and deflection with equal probability the rest of the time. So cooperate with probability 0.75 and defect with probability 0.25
### Species 9: Semi-random defecting
Individuals of this species will defect with probability 0.75 and cooperate with probability 0.25
### Species 10: Predator
This is a smart strategy that runs a very small neural net (beginning with random weights in the beginning but the network creates a small generative model that tries to predate on the other strategies by knowing the games and learning from the play of the other strategies. May be some RNN architecture or something??) and then keeps adapting to the game.

## Rules of the universe
1. In each generation, each individual plays a match with every other individual.
2. In a match there are at least 1000 games after which there is a random counter which when activated ends the game. As the game goes on for more ad more rounds after the 1000th round, it becomes mroe and more likely that the match will end. A match should on an average exist for 1010 games.
3. Once the match is over, each individual get their average score of the match.
4. On each round, there is a 1% probability that the choice of each individual will randomly change. However, the strategies of the individuals will assume that they have played the move that has been played go from there.
5. Each species begin with 100 individuals. Each individual has their own tag/id.
6. After each generation, the bottom half is culled and the top half replicate themselves. There is a 0.5% probability that the replication will create an individual of another species, with each species being equally likely.

## What we are interested in
We want to see how the individual species perform in this universe. We want to see their population graph over 50 generations.

## Game interface
1. Start Screen
Explains the game and lays out the rules. Gives the payoffs and explains why defecting seems better but is perhaps not.
2. Universe Page
Contains the species types and their invidual rules. Also contains the rules of the universe.
3. Next Generation Button
When pressed, runs the entire tounrament for the generation, selsects the top half and replicates them with all the rules of the games.
4. Option to Skip to generation 50
When pressed, runs the generation game to its entirety and reports the results by showing the trajectory of each species across a graph with generation in the horizontal axis.
5. Tries to explain why what happened has happened and what can we know about evolution from it.

