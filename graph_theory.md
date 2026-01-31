# Graph Theory

## Graphs: Basic Definitions and Results
A graph is defined to be a pair of sets $G=(V,E)$, where $V$ is a non-empty set and any element of $E$ has an id and two end-points which lie in V.
**Examples**
1. Empty Graph/ Null graph: It is a graph where $E$ is empty.
2. Simple Graph: It is a graph where for any pair of elements $(u,v)$ in $V$, there exists at most one edge in $E$ between the pair of vertices.
*All the graphs we shall be encountering for now will be simple*
3. Cycle: It is a graph where $V=\{v_1, v_2, \dots, v_n\}$ and $E=\{(v_1,v_2), (v_2, v_3),\dots, (v_{n-1}, v_n), (v_n, v_1)\}$
4. Path:  It is a graph where $V=\{v_1, v_2, \dots, v_n\}$ and $E=\{(v_1,v_2), (v_2, v_3),\dots, (v_{n-1}, v_n)\}$.
*Koinsberg bridge problem*
![Image](koinsberg.jpg)
In the above image, we can see map of Koinsberg where there are seven bridges on a river connecting various parts of the city. The aim is to prove or disprove:
"It is possible to cross all the seven bridges one after another by in some order without crossing any bridge twice or crossing the river in any other way."
This problem is deeply related to Euler circuits and Euler paths. In fact this problem was solved by Euler who disproved the above statement using the notion of Euler paths/circuits. Another similar concept is a Hamiltonian path/circuit where the aim is to traverse all the vertices of a graph without visiting any vertex more than once.
5. Complete Graph: The complete graph of $n$ vertices is the simple graph with vertex set of $n$ elements and any two pair of vertices having an edge between them. Clearly, the complete graph of $n$ vertices, denoted by $K_n$ has $\frac{n(n-1)}{2}$ edges.

### Graph inclusions and equivalences
Given graphs $G=(V,E)$ and $G'=(V',E')$, $G$ is said to be a *sub-graph* of $G'$ if $V\subseteq V'$ and $E\subseteq E'$. A function $f:G\to G'$, which is basically two functions $f_V:V\to V'$ and $f_E:E\to E'$, is said to be a *graph homomorphism* if for any pair of vertices $\{u,v\}\in E$, $f_E((u,v)) = (f_V(u), f_V(v))$. The graphs $G$ and $G'$ are said to be *isomorphic* if there exists a *graph isomorphism*, i.e., an invertivble graph homomorphism between the two graphs. We do NOT distinguish between two isomorphic graphs.

### Handshake Results
The degree of a vertex in an (undirected) graph is defined to be the number of edges starting/ending from the said vertex.
**Theorem**
The sum of degrees of all the vertices in an (undirected) graph is equal to twice the number of edges of the graph.
**Theorem**(Handshake Theorem)
In any finite graph, there are at least two vertices having the same degree.
(The prooof uses pigeonhole principle)

## Pigeonhole Principle
This principle has four forms:
+ PP1: Given n pigeoholes and at least n+1 pigeons, there will be at least one pigeohole containing at least two pigeons.
+ PP2: Given n pigeoholes and at least $nk+1$ many pigeons, there will be at least one pigeonhole containing at least $k+1$ pigeons.
+ PP3: Given $n$ pigeonholes and $a_1 + a_2 + \dots + a_n - n + 1$ or more pigeons, there will be at least one $i$ between 1 and n such that the $i$-th pigeonhole contains at least $a_i$ many pigeons.
+ PP4: Given real numbers $a_1, a_2, \dots, a_n$ and their arithmetic mean $\overline{a}$, there will be at least two elements $a_i, a_j$ among the given real numbers such that $a_i\leq\overline{a}\leq a_j$. (Though stated only for arithmetic means, given sufficient criteria for the other means to exist, the same would be true for those means as well such as GM or HM or RMS since all of them are means of some monotone functions applied to the real numbers.)

*Proof of Handshake Theorem*
Assume that the graph as $n$ vertices. Then for any vertex $v$,  $deg(v)\leq n-1$. Let $D=\{deg(v):v\in V\}$.  Set $D$ to be the set of pigeonholes and $V$ to be the set of pigeons. Now, if $|D|<|V|$, then by pigeonhole principle, there exist at least elements in $V$ giving the same value in $D$, and therefore the result will be proved. Also, note that $D\subseteq\{0,1,\dots,n-1\}$. Hence $|D|\leq n=|V|$.  So, it suffices to show that $|D|\neq n$, i.e., $D\neq\{0,1,\dots, n-1\}$. Now, if $0\in D$, then there exists a vertex which is not connected to any other vertex. However, if at the same time, $n-1\in D$, then there must be another vertex which is connected to every vertex in the graph. So, $\{0,n-1\}\not\subseteq D$. Hence, $D\neq\{0,1,\dots, n-1\}$.

### Party Problem
Suppose on an island there are six cities with every pair of them connected by bus or train. Show that there exist a trio of cities mutually connected by the same mode of transport.
*Solution*
We already know of a purely counting based argument which uses graph theory to some depth. Here we shall be presenting a "simpler" solution and we shall extend the problem also.
Fix any city $A$ and apply pigeonhole principle on the five cities connected to $A$ to find without loss of generality, three cities B, C, and D such that each of them is connected to A by train. Now if B and C are connected by train, then A,B,C form the desired trio of cities. Similarly, if C and D are connected be train, then A, C, D form the desired trio of cities and if D and B are connected by train, then A, B, D form the desired trio of cities. So, for the sake of argumet, it suffices to consider B,C; C,D; and D,B to be connected by bus. However, now B, C, D form a trio of cities mutually connected by bus.

### A list of problems
1. Show that if we consider a set of $n+1$ elements from the set $\{1, 2, \dots, 2n\}$, then there exists a pair of elements from the subset such that one is a multiple of the other.
2. Show that among a set of $n+1$ integers, there always exist a pair of elements such that their difference is divisible by $n$.
3. Proive that among a set of 52 integers, there will always be a pair of integers whose squares' difference is divisible by 100.
4. Prove that if 100 numbers are chosen from the first 200 natural numbers with at least one of them being less than 16, then there will be a pair of elements from the chosen numbers such that one is divisible by the other.
5. Consider an equilateral triangle of total area 1. If seven points are chosen inside the circle, then show that there exists a trio of points such that the traingle formed by them has areas less than 0.25.
6. What is the smallest number $n$ such that any arrangement of $n$ points on the circumference of a circle will produce a trio of points subtending less than or equal to 18 degrees?
