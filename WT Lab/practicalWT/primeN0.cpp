#include<iostream>
using namespace std;

void prime(int n){

    int temp=n;
    int sum=0;
    if(temp==1){
        cout<<endl<<"the number is neither prime or composi\n";
    }
    if(temp==2){
        cout<<endl<<"The number is prime\n";
    }
    for(int i=1;i<=n;i++){
        if(n%i==0){
            sum++;
        }
    }

    
    if(sum>2) cout<<endl<<"The number is prime\n";
    else
    cout<<endl<<"The number is composit\n";
}

int main(){

        cout<<"Enter number :\n";
        int n;

        cin>>n;

        prime(n);
        cout<<endl<<"answer is done\n";
    return 0;
}

// Enter number :
// 5

// The number is composit

// answer is done

