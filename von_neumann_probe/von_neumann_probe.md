# Basic Theory of von Neumann Probes

In this note, we discuss the basci theory of von Neumann probes using nioce visuals and stunning graphics.

## Definition of von Neumann Probes
A von Neumann probe is defined to be an entity $V$ made up of some amount of physical resource $R(V)$. Every von Neumann probe is said to be in some species. Every von Neumann probe has the following properties:
At each time step (which is to be considered to be one generation):
1. Every probe disintegrates with some probability $P_D(V)$.
2. Every probe produces a copy of itself with some probability $P_R(V)$.
3. A fixed set of tuples $(R_R, var_R)$. Here $R_R$ denotes the amount of resources consumed in the process of replication. THe number $var_R$ denotes the variance of the offspring difference.
So, any von-Neumann probe is considered to be an ordered tuple of real numbers $(R, P_D, P_R, R_R, var_R, Parent)$. Every von Neumann probe has a parent from which it is replicated. Note that if a probe $V'$ is formed from probe $V$, then its parameters will be $V'=(R_R, P'_D, P'_R, R'_R, var'_R, V)$, where the dashed quntities are given by:
+ $P'_D = /max(0.005, min(0.995,P_D + X_1))$
+ $P'_R = /max(0.01, /min(0.99, P_R + X_2))$
+ $R'_R = R_R\times \exp(X_3)$
+ $var'_R = var_R\times \exp(X_4)$.
where $X_i$ are iid $N(0,var_R)$ random variables.
Any species is given by a fixed range of $P_D$, $P_R$, $R$ and $R_R$ value ranges where the $P_D$ and $P_R$ ranges are linear and the resourse ranges are logarithmic.

## Starting Set-up
In the beginning we start with only one species of von-Neumann probe with $N$ individuals each having the parameter valkues within some fixed range. The aim is to create a time graph showing the following things:
1. Number of species
2. Total number of existing individuals
3. Total number of births in a generation
4. Total number of deaths in a generation
5. Relative size of the largest species
6. Realtive size of the smallest species (only if there are more than one species)
7. Amount of resourse being consumed per generation (euql to total number of resources used in replication exclkuding the resource contents of the parents)
The values of $N$ and the initial species can be tuned by the user and the initial population is determined by smapling at random from the given initial ranges (specified when species was specified). We want length 0.1 length slabs for the probability ranges and one 10 fold increse or decrese range in the resource ranges.


