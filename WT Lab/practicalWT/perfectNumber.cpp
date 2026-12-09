#include<iostream>
using namespace std;

void perfect(int n){

    int temp=n;
    int sum=0;
    for(int i=1;i<n;i++){
        if(n%i==0){
            sum +=i;
        }
    }
    if(sum==temp){
        cout<<endl<<"The number is perfect\n";
    }
    else
    cout<<endl<<"The number is not perfect\n";
}

int main(){

        cout<<"Enter number :\n";
        int n;
        cin>>n;

        perfect(n);
        cout<<endl<<"answer is done\n";
    return 0;
}



// Enter number :
// 7

// The number is not perfect

// answer is done