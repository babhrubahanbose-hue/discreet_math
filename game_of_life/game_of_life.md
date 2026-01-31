# Game of Life

This is a simplistic game designed to analyze and explain how the lack of ergodicity works. The game goes on like this:
1. In the beginning, the rules of the game are explained to a player and his/her consent for playing the game.
2. The player will begin with an initial wealth of 1 million dollars.
3. At each step, with probability 0.5, the wealth will become 1.5 times the original wealth and with probability 0.5, the wealth will become 0.6 times the original wealth of the player.
4. The game will be played 1000 times.
5. Throughout these 1000 iterations, the current wealth will be plotted along with the expected wealth at each step and shown on a graph.

The entire set-up should be deployed from a UI where the rules of the game will be written followed by an accept challenge button. The button when created will ask for a prompt for the number of rounds with options 100, 200, 500, 1000, 2000, 5000, 100000. Once the number of rounds is set, the game will be played internally and the amount of wealth after every 5% of the progress  displayed. Moreover, the values at each iteration are stored and finally depicted as a plot on the graph. Simultaneously on the graph, there should be the plot of the ensemble average as time progresses.

When this is shown, there should be another link aksing for Do you want to know why you lost? When clicked, the link displays the explanation of the time and ensemble average differences in the ergodicity question. We will compute the time and ensemble averages of the game at each time step showing the complete computations.

The explanation is:
1. The ensemble average is very easy to compute $0.5(1.5 W + 0.6 W) = 1.05W$ showing an expected 5% increase in wealth as per the ensemble average.
2. The time average is a bit trickier to compute and is done using Markovian techniques where it is observed that the logarithm of the wealth follows a random walk with equally likely movement of $log(1.5) = log(3) - log(2)$ in the increasing direction and $log(0.6) = log(3) - log(5)$ in the negative direction. Hence the expected offset at each step is $0.5(log(1.5) + log(0.6)) = 0.5 log(0.9) = 0.5 log(1-0.1)$. This shows approxmiately an expected dcrease in the wealth as time progresses. Hence although as time progresses, the ensemble average blows up towards inifnity while the time average of a branch goes down.

All of this should be seen to be implemented in a web-ui app that I want to open with the command "game-of-life" on the terminal.
